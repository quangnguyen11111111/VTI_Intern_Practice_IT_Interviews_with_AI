// Tác dụng: Kiểm thử API admin bật/tắt máy GPU L4 người phỏng vấn ảo `/admin/avatar-server` (AVATAR-1) với Compute
//   Engine giả (MockAvatarVmGateway): chỉ admin gọi được, Bật/Tắt trả 202 rồi chạy nền, máy chỉ dừng (không xoá), có audit.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'avatar_vm_integration_access_secret_key_at_least_32_c';
  process.env.JWT_REFRESH_SECRET = 'avatar_vm_integration_refresh_secret_key_at_least_32_c';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
  process.env.AVATAR_PROVIDER = 'livetalking';
  process.env.AVATAR_SERVER_URL = 'http://35.185.178.255:8010';
  process.env.AVATAR_SERVER_TOKEN = 'test-avatar-token-0123456789';
  process.env.AVATAR_VM_CONTROL = 'enabled';
  process.env.AVATAR_GCP_PROJECT = 'test-project';
  process.env.AVATAR_GCP_ZONES = 'zone-b,zone-a';
});

import app from '../../src/app';
import { container } from '../../src/config/di';
import User from '../../src/models/user.model';
import AuditLog from '../../src/models/audit-log.model';
import { ApiRateLimitModel as ApiRateLimit } from '../../src/models/api-rate-limit.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAvatarVmGateway } from '../../src/services/avatar/vm/MockAvatarVmGateway';
import { AvatarVmService } from '../../src/services/avatar/vm/AvatarVmService';

let mongo: MongoMemoryServer;
const API = '/api/v1/admin/avatar-server';

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  MockAvatarVmGateway.reset();
  await Promise.all([User.deleteMany({}), AuditLog.deleteMany({}), ApiRateLimit.deleteMany({})]);
});

let seq = 0;
async function login(role: 'ADMIN' | 'CANDIDATE') {
  seq += 1;
  const user = await User.create({
    email: `avatar-vm-${role.toLowerCase()}-${seq}@example.com`,
    passwordHash: 'not-used',
    fullName: 'Avatar VM Tester',
    role,
    status: 'ACTIVE',
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return { userId: user._id.toString(), authorization: `Bearer ${accessToken}` };
}

describe('AVATAR-1: /admin/avatar-server', () => {
  it('không đăng nhập → 401; ứng viên → 403 (kể cả xem trạng thái)', async () => {
    await request(app).get(API).expect(401);
    const candidate = await login('CANDIDATE');
    await request(app).get(API).set('Authorization', candidate.authorization).expect(403);
    await request(app).post(`${API}/start`).set('Authorization', candidate.authorization).expect(403);
    expect(MockAvatarVmGateway.calls.filter((c) => c.op === 'startInstance')).toHaveLength(0);
  });

  it('admin: OFF → Bật (202, chạy nền) → READY → Tắt → OFF; mỗi thao tác có audit', async () => {
    const admin = await login('ADMIN');
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'TERMINATED' };
    const off = await request(app).get(API).set('Authorization', admin.authorization).expect(200);
    expect(off.body.data).toMatchObject({ enabled: true, phase: 'OFF', vm: { zone: 'zone-a' } });

    const started = await request(app).post(`${API}/start`).set('Authorization', admin.authorization).expect(202);
    expect(started.body.data.job.kind).toBe('START');
    await container.resolve(AvatarVmService).waitForJob();

    const ready = await request(app).get(API).set('Authorization', admin.authorization).expect(200);
    expect(ready.body.data).toMatchObject({ phase: 'READY', rendererReady: true, vm: { zone: 'zone-a', status: 'RUNNING' } });

    // Bấm Bật lần nữa khi đang chạy → 409
    await request(app).post(`${API}/start`).set('Authorization', admin.authorization).expect(409);

    await request(app).post(`${API}/stop`).set('Authorization', admin.authorization).expect(202);
    await container.resolve(AvatarVmService).waitForJob();
    // Chỉ dừng, không xoá: lần sau bấm Bật mở lại đúng máy này
    expect(MockAvatarVmGateway.vm).toMatchObject({ zone: 'zone-a', status: 'TERMINATED' });

    const audits = await AuditLog.find({ resourceType: 'AVATAR_VM' }).sort({ timestamp: 1 }).lean();
    expect(audits.map((a) => [a.action, a.outcome])).toEqual([
      ['START_AVATAR_VM', 'SUCCESS'],
      ['START_AVATAR_VM', 'FAILURE'],
      ['STOP_AVATAR_VM', 'SUCCESS'],
    ]);
    expect(String(audits[0].actor)).toBe(admin.userId);
  });

  it('body lạ bị từ chối (400)', async () => {
    const admin = await login('ADMIN');
    await request(app).post(`${API}/start`).set('Authorization', admin.authorization).send({ zone: 'x' }).expect(400);
  });
});
