// Tác dụng: Kiểm thử API admin sơ đồ luồng chức năng: chỉ ADMIN xem được, dữ liệu trả về đúng cấu trúc.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import bcrypt from 'bcryptjs';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_key_at_least_32_characters_long_12345';
  process.env.JWT_REFRESH_SECRET = 'test_jwt_refresh_secret_key_at_least_32_characters_long_67890';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import User, { IUser } from '../../src/models/user.model';
import { generateAuthTokens } from '../../src/utils/token';
import app from '../../src/app';

const ENDPOINT = '/api/v1/admin/project-map';

describe('Admin project map API', () => {
  let mongoReplSet: MongoMemoryReplSet;

  beforeAll(async () => {
    mongoReplSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(mongoReplSet.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoReplSet.stop();
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  const tokenFor = async (role: IUser['role']) => {
    const user = await User.create({
      email: `user_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`,
      passwordHash: await bcrypt.hash('TestPassword123', 10),
      fullName: 'Test User',
      role,
      status: 'ACTIVE',
      authVersion: 0,
      credentialVersion: 0
    });
    return generateAuthTokens(user._id.toString(), user.role).accessToken;
  };

  it('không có token → 401', async () => {
    const res = await request(app).get(ENDPOINT);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_UNAUTHORIZED');
  });

  it('CANDIDATE → 403', async () => {
    const res = await request(app)
      .get(ENDPOINT)
      .set('Authorization', `Bearer ${await tokenFor('CANDIDATE')}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH_FORBIDDEN');
  });

  it('ADMIN → 200, trả danh sách chức năng và mô tả file', async () => {
    const res = await request(app)
      .get(ENDPOINT)
      .set('Authorization', `Bearer ${await tokenFor('ADMIN')}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const map = res.body.data;
    expect(map.schemaVersion).toBe(2);
    expect(map.features.length).toBe(map.stats.features);
    expect(map.features.map((feature: { id: string }) => feature.id)).toContain('conversation');
    // Mỗi ô có câu "làm gì" cho người mới đọc.
    expect(typeof map.features[0].children[0].does).toBe('string');
    expect(map.fileDescriptions['src/services/conversation/ConversationService.ts']).toMatch(/answerTurn/);
  });

  it('query lạ → 400', async () => {
    const res = await request(app)
      .get(`${ENDPOINT}?unexpected=1`)
      .set('Authorization', `Bearer ${await tokenFor('ADMIN')}`);
    expect(res.status).toBe(400);
  });
});
