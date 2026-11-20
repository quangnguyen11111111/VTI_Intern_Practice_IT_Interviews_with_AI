// Tác dụng: Kiểm thử hạn mức và giới hạn tần suất tải JD/CV.
import 'reflect-metadata';

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
} from 'vitest';

import express, { Express } from 'express';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

import { ApiRateLimitModel } from '../../src/models/api-rate-limit.model';
import { ApiRateLimitRepository } from '../../src/repositories/api-rate-limit.repository';
import { RateLimitMiddleware } from '../../src/middlewares/rate-limit.middleware';

import { IntakeQuotaModel } from '../../src/models/intake-quota.model';
import { IntakeQuotaRepository } from '../../src/repositories/intake-quota.repository';
import { IntakeQuotaService } from '../../src/services/quota/IntakeQuotaService';
import { IntakeQuotaMiddleware } from '../../src/middlewares/intake-quota.middleware';
import { globalErrorHandler } from '../../src/middlewares/error.middleware';

/*
 * P1-26: Rate limit + quota for document intake.
 *
 * These exercise the middleware directly on a minimal express app
 * instead of booting the full application (no AI provider / consent
 * / file-parsing concerns to stub out).
 */

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_key_at_least_32_characters_long_12345';
process.env.JWT_REFRESH_SECRET = 'test_jwt_refresh_secret_key_at_least_32_characters_long_67890';

let mongoReplSet: MongoMemoryReplSet;

beforeAll(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
  });

  await mongoose.connect(mongoReplSet.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoReplSet.stop();
});

beforeEach(async () => {
  await ApiRateLimitModel.deleteMany({});
  await IntakeQuotaModel.deleteMany({});
});

const fakeUserMiddleware = (userId: string) =>
  (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as any).user = { _id: { toString: () => userId } };
    next();
  };

describe('P1-26: Intake rate limit middleware', () => {
  it('allows requests up to the limit and rejects the one after', async () => {
    const app = express();
    const rateLimitMiddleware = new RateLimitMiddleware(new ApiRateLimitRepository());

    const limiter = rateLimitMiddleware.create({
      keyPrefix: 'intake:document:test',
      limit: 2,
      windowMs: 60_000,
      keyGenerator: (req) => (req.user ? req.user._id.toString() : req.ip || 'unknown'),
    });

    app.use(fakeUserMiddleware('user-rate-limit'));
    app.post('/intake-like', limiter, (_req, res) => res.status(201).json({ success: true }));
    app.use(globalErrorHandler);

    await request(app).post('/intake-like').expect(201);
    await request(app).post('/intake-like').expect(201);

    const blocked = await request(app).post('/intake-like').expect(429);

    expect(blocked.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('scopes the limit per user key', async () => {
    const app = express();
    const rateLimitMiddleware = new RateLimitMiddleware(new ApiRateLimitRepository());

    const limiter = rateLimitMiddleware.create({
      keyPrefix: 'intake:document:peruser',
      limit: 1,
      windowMs: 60_000,
      keyGenerator: (req) => (req.user ? req.user._id.toString() : req.ip || 'unknown'),
    });

    app.use((req, _res, next) => {
      (req as any).user = { _id: { toString: () => req.header('x-test-user') } };
      next();
    });
    app.post('/intake-like', limiter, (_req, res) => res.status(201).json({ success: true }));
    app.use(globalErrorHandler);

    await request(app).post('/intake-like').set('x-test-user', 'alice').expect(201);
    await request(app).post('/intake-like').set('x-test-user', 'alice').expect(429);
    await request(app).post('/intake-like').set('x-test-user', 'bob').expect(201);
  });
});

describe('P1-26: Intake daily quota middleware', () => {
  const buildApp = (shouldFail: boolean): Express => {
    const app = express();

    const repository = new IntakeQuotaRepository();
    const service = new IntakeQuotaService(repository);
    const quotaMiddleware = new IntakeQuotaMiddleware(service);

    app.use(fakeUserMiddleware('user-quota'));
    app.post('/intake-like', quotaMiddleware.create(), (_req, res) => {
      if (shouldFail) {
        res.status(500).json({ success: false });
        return;
      }

      res.status(201).json({ success: true });
    });
    app.use(globalErrorHandler);

    return app;
  };

  it('rejects once the daily quota is exhausted', async () => {
    process.env.DAILY_INTAKE_QUOTA = '2';
    process.env.QUOTA_TIMEZONE = 'Asia/Ho_Chi_Minh';

    const app = buildApp(false);

    const first = await request(app).post('/intake-like').expect(201);
    expect(first.headers['x-intake-quota-remaining']).toBe('1');

    const second = await request(app).post('/intake-like').expect(201);
    expect(second.headers['x-intake-quota-remaining']).toBe('0');

    const third = await request(app).post('/intake-like').expect(429);
    expect(third.body.code).toBe('INTAKE_QUOTA_EXCEEDED');
  });

  it('releases the reservation when the downstream handler fails, so the slot can be reused', async () => {
    process.env.DAILY_INTAKE_QUOTA = '1';
    process.env.QUOTA_TIMEZONE = 'Asia/Ho_Chi_Minh';

    const app = buildApp(true);

    await request(app).post('/intake-like').expect(500);

    await new Promise((resolve) => setTimeout(resolve, 50));

    const quota = await IntakeQuotaModel.findOne({ userId: 'user-quota' });
    expect(quota?.used).toBe(0);
  });

  it('commits the reservation on success, permanently consuming the slot', async () => {
    process.env.DAILY_INTAKE_QUOTA = '1';
    process.env.QUOTA_TIMEZONE = 'Asia/Ho_Chi_Minh';

    const app = buildApp(false);

    await request(app).post('/intake-like').expect(201);

    await new Promise((resolve) => setTimeout(resolve, 50));

    const quota = await IntakeQuotaModel.findOne({ userId: 'user-quota' });
    expect(quota?.used).toBe(1);
    expect(quota?.reservations[0]?.status).toBe('COMMITTED');
  });

  it('is independent from the interview quota pool (separate collection)', async () => {
    process.env.DAILY_INTAKE_QUOTA = '5';
    process.env.QUOTA_TIMEZONE = 'Asia/Ho_Chi_Minh';

    const app = buildApp(false);
    await request(app).post('/intake-like').expect(201);

    const { InterviewQuotaModel } = await import('../../src/models/interview-quota.model');
    const interviewQuota = await InterviewQuotaModel.findOne({ userId: 'user-quota' });
    expect(interviewQuota).toBeNull();
  });
});
