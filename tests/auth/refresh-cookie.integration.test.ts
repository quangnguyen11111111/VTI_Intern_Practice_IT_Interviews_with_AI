// Tác dụng: Kiểm thử M7 refresh token qua cookie HttpOnly: có header `X-Refresh-Transport: cookie` thì token nằm
//   trong cookie (không có trong body), refresh / logout đọc cookie; không có header thì cookie bị bỏ qua (chống
//   CSRF) và luồng body cũ giữ nguyên.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_key_at_least_32_characters_long_12345';
  process.env.JWT_REFRESH_SECRET = 'test_jwt_refresh_secret_key_at_least_32_characters_long_67890';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import RefreshToken from '../../src/models/refresh-token.model';
import { ApiRateLimitModel } from '../../src/models/api-rate-limit.model';
import { REFRESH_COOKIE_NAME } from '../../src/utils/refresh-cookie';
import { REFRESH_REUSE_GRACE_MS } from '../../src/services/auth/refresh-logout';

let replSet: MongoMemoryReplSet;
const COOKIE_MODE = { 'X-Refresh-Transport': 'cookie' };

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await RefreshToken.deleteMany({});
  await ApiRateLimitModel.deleteMany({});
});

const setCookieOf = (res: request.Response): string => {
  const raw = res.headers['set-cookie'] as unknown as string[] | string | undefined;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`)) ?? '';
};
const cookiePair = (setCookie: string) => setCookie.split(';')[0];

async function registerWithCookie(email = 'cookie@example.com') {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .set(COOKIE_MODE)
    .send({ email, password: 'StrongPassword123', fullName: 'Cookie User' });
  expect(res.status).toBe(201);
  return res;
}

describe('M7 refresh token qua cookie HttpOnly', () => {
  it('đăng ký ở chế độ cookie: Set-Cookie HttpOnly, SameSite=Strict, Path=/api/v1/auth; body không có refreshToken', async () => {
    const res = await registerWithCookie();
    const setCookie = setCookieOf(res);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    expect(setCookie).toMatch(/Path=\/api\/v1\/auth/);
    expect(setCookie).toMatch(/Expires=/);
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    expect(res.body.data.tokens.refreshToken).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(cookiePair(setCookie).split('=')[1]);
  });

  it('refresh bằng cookie (body rỗng) xoay vòng token; cookie cũ không dùng lại được', async () => {
    const first = cookiePair(setCookieOf(await registerWithCookie()));
    const refreshed = await request(app).post('/api/v1/auth/refresh').set(COOKIE_MODE).set('Cookie', first).send({});
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.tokens.refreshToken).toBeUndefined();
    const second = cookiePair(setCookieOf(refreshed));
    expect(second).not.toBe(first);

    // Sau khoảng ân hạn F-20.1 (10 giây) cookie cũ là dùng lại thật → 401.
    await RefreshToken.updateMany(
      { replacedByJti: { $exists: true } },
      { revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1000) }
    );
    const replay = await request(app).post('/api/v1/auth/refresh').set(COOKIE_MODE).set('Cookie', first).send({});
    expect(replay.status).toBe(401);
  });

  it('F-20.1: F5 giữa lúc refresh (trình duyệt không nhận cookie mới, gửi lại cookie cũ trong ân hạn) → vẫn đăng nhập, cookie mới', async () => {
    const first = cookiePair(setCookieOf(await registerWithCookie()));
    const aborted = await request(app).post('/api/v1/auth/refresh').set(COOKIE_MODE).set('Cookie', first).send({});
    expect(aborted.status).toBe(200); // server đã xoay vòng, nhưng phản hồi coi như bị huỷ

    const afterReload = await request(app).post('/api/v1/auth/refresh').set(COOKIE_MODE).set('Cookie', first).send({});
    expect(afterReload.status).toBe(200);
    const third = cookiePair(setCookieOf(afterReload));
    expect(third).not.toBe(first);
    expect(third).not.toBe(cookiePair(setCookieOf(aborted)));
    expect(await RefreshToken.countDocuments({ isRevoked: false })).toBe(1);
  });

  it('không có header thì cookie bị bỏ qua (chống CSRF): refresh chỉ có cookie → 400 thiếu token', async () => {
    const first = cookiePair(setCookieOf(await registerWithCookie()));
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', first).send({});
    expect(res.status).toBe(400);
    expect(setCookieOf(res)).toBe('');
  });

  it('logout bằng cookie: thu hồi token và xoá cookie', async () => {
    const first = cookiePair(setCookieOf(await registerWithCookie()));
    const res = await request(app).post('/api/v1/auth/logout').set(COOKIE_MODE).set('Cookie', first).send({});
    expect(res.status).toBe(200);
    const cleared = setCookieOf(res);
    expect(cleared).toMatch(new RegExp(`^${REFRESH_COOKIE_NAME}=;`));
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(await RefreshToken.countDocuments({ isRevoked: false })).toBe(0);
    const after = await request(app).post('/api/v1/auth/refresh').set(COOKIE_MODE).set('Cookie', first).send({});
    expect(after.status).toBe(401);
  });

  it('logout với cookie không hợp lệ vẫn xoá cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set(COOKIE_MODE)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=not-a-jwt`)
      .send({});
    expect(res.status).toBe(401);
    expect(setCookieOf(res)).toMatch(new RegExp(`^${REFRESH_COOKIE_NAME}=;`));
  });

  it('không có header: luồng body cũ giữ nguyên (token trong body, không Set-Cookie)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'body@example.com', password: 'StrongPassword123', fullName: 'Body User' });
    expect(res.status).toBe(201);
    expect(res.body.data.tokens.refreshToken).toBeTruthy();
    expect(setCookieOf(res)).toBe('');
  });

  it('CORS cho phép gửi cookie (Access-Control-Allow-Credentials) với origin trong danh sách', async () => {
    const res = await request(app)
      .options('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-refresh-transport');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
