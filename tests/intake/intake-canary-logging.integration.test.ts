// Tác dụng: Kiểm thử log không bị rò nội dung CV/JD thô.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'intake_canary_access_secret_key_at_least_32_chars12';
  process.env.JWT_REFRESH_SECRET = 'intake_canary_refresh_secret_key_at_least_32_chars34';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import SkillNode from '../../src/models/skill-node.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([User.deleteMany({}), SkillNode.deleteMany({}), CandidateProfile.deleteMany({})]);
  await SkillNode.create({ code: 'REACT', name: { en: 'React', vi: 'React' }, kind: 'FRAMEWORK' });
});

const createCandidate = async () => {
  const user = await User.create({
    email: 'canary-candidate@example.com',
    passwordHash: 'not-used',
    fullName: 'Canary Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return `Bearer ${accessToken}`;
};

const CANARY = 'CANARY_PII_7f3a9c2e1b';

describe('P1-4 raw CV content (and a canary planted inside it) never reaches the logs', () => {
  it('grepping every log line written during a CV-upload session for the canary returns nothing', async () => {
    // Force the AI path to fail strict-schema validation (an attacker-influenced or malformed
    // provider response), which is the one call site that used to bypass the allowlisted
    // structured logger via a raw console.error(..., zodError) — see src/services/ai/extraction-prompt.ts.
    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValueOnce({
      data: { unexpectedField: CANARY } as any,
      audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
    });

    const lines: string[] = [];
    const captureStream = (stream: NodeJS.WriteStream) => {
      const originalWrite = stream.write.bind(stream);
      vi.spyOn(stream, 'write').mockImplementation(((chunk: any, ...rest: any[]) => {
        lines.push(typeof chunk === 'string' ? chunk : chunk.toString());
        return originalWrite(chunk, ...(rest as []));
      }) as typeof stream.write);
    };
    captureStream(process.stdout);
    captureStream(process.stderr);

    const captureConsole = (method: 'log' | 'info' | 'warn' | 'error') => {
      const original = console[method].bind(console);
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
        original(...(args as []));
      });
    };
    (['log', 'info', 'warn', 'error'] as const).forEach(captureConsole);

    try {
      const authorization = await createCandidate();
      const cvText = [
        'Kinh nghiem lam viec',
        `Backend Developer tai cong ty X, 2021-2024. Ma du an noi bo: ${CANARY}.`,
        'Xay dung va van hanh dich vu backend quy mo lon bang Node.js va MongoDB.',
        '',
        'Ky nang',
        'JavaScript, React, Node.js, MongoDB, Docker',
        '',
        'Hoc van',
        'Dai hoc Bach Khoa, Cong nghe thong tin, 2021',
      ].join('\n');

      const response = await request(app)
        .post('/api/v1/intake/cv')
        .set('Authorization', authorization)
        .send({ text: cvText })
        .expect(201);

      expect(response.body.data.extractionMode).toBe('LEXICAL');
    } finally {
      vi.restoreAllMocks();
    }

    const joined = lines.join('');
    expect(joined, 'no single captured log line may contain the canary planted in the uploaded CV').not.toContain(CANARY);
  });
});
