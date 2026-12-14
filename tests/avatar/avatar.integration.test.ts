// Tác dụng: Kiểm thử API người phỏng vấn ảo `/interviews/:id/avatar/*` (CALL-1 C3) với máy dựng hình giả
//   (MockAvatarRenderer) và TTS giả: mở/đóng kết nối, chỉ đọc câu đang hỏi, gật đầu (C5b, lỗi không 503), lỗi máy dựng hình → 503 để client
//   chuyển chế độ dự phòng, mất phiên → 409, không cho gửi văn bản tuỳ ý.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'avatar_integration_access_secret_key_at_least_32_c12';
  process.env.JWT_REFRESH_SECRET = 'avatar_integration_refresh_secret_key_at_least_32_c34';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
  process.env.AVATAR_PROVIDER = 'livetalking';
  process.env.AVATAR_SERVER_URL = 'http://avatar.test:8010';
  process.env.AVATAR_SERVER_TOKEN = 'test-avatar-token-0123456789';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { AiSettingsModel } from '../../src/models/ai-settings.model';
import { ApiRateLimitModel as ApiRateLimit } from '../../src/models/api-rate-limit.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAvatarRenderer } from '../../src/services/avatar/providers/MockAvatarRenderer';
import { MockTextToSpeechProvider } from '../../src/services/avatar/tts/MockTextToSpeechProvider';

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
  MockAvatarRenderer.reset();
  MockTextToSpeechProvider.synthesized = [];
  await Promise.all([
    User.deleteMany({}),
    InterviewSessionModel.deleteMany({}),
    InterviewQuestionModel.deleteMany({}),
    AiSettingsModel.deleteMany({}),
    ApiRateLimit.deleteMany({}),
  ]);
});

const OFFER = { type: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n' };

let seq = 0;
async function createCandidate() {
  seq += 1;
  const user = await User.create({
    email: `avatar-candidate-${seq}@example.com`,
    passwordHash: 'not-used',
    fullName: 'Avatar Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return { userId: user._id.toString(), authorization: `Bearer ${accessToken}` };
}

// Moi phien co noi dung cau hoi rieng (TTS duoc cache theo van ban, dung chung giua cac test).
async function createSession(userId: string, options: { status?: string; strategy?: string } = {}) {
  seq += 1;
  const session = await InterviewSessionModel.create({
    userId,
    status: options.status ?? 'IN_PROGRESS',
    version: 2,
    setupData: { language: 'VI', strategy: options.strategy ?? 'ADAPTIVE' },
  });
  const make = (order: number) =>
    InterviewQuestionModel.create({
      sessionId: session._id,
      ownerId: userId,
      order,
      difficulty: 2,
      kind: 'MAIN',
      content: { en: `Question ${seq}.${order}?`, vi: `Câu hỏi ${seq}.${order} là gì?` },
      interviewerLead: order === 1 ? { en: 'Hello.', vi: 'Chào bạn.' } : null,
      askedAt: new Date(),
    });
  const current = await make(1);
  const other = await make(2);
  await InterviewSessionModel.updateOne(
    { _id: session._id },
    {
      $set: {
        conversation: {
          stage: 'MAIN',
          plan: [],
          currentQuestionId: current._id.toString(),
          mainAsked: 1,
          followUpsUsed: 0,
          aiProbesUsed: 0,
          replanCount: 0,
          difficultyShift: 0,
          coverageHistory: [],
          skillSignals: [],
          usedBankItemIds: [],
        },
      },
    }
  );
  return { sessionId: session._id.toString(), questionId: current._id.toString(), otherQuestionId: other._id.toString() };
}

const base = (sessionId: string) => `/api/v1/interviews/${sessionId}/avatar`;
const ops = () => MockAvatarRenderer.calls.map((call) => call.op);

describe('GET /interviews/:id/avatar/status', () => {
  it('báo sẵn sàng kèm ICE server khi máy dựng hình trả lời health', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    const res = await request(app).get(`${base(sessionId)}/status`).set('Authorization', authorization);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ provider: 'livetalking', available: true, connected: false });
    expect(res.body.data.iceServers[0].urls).toMatch(/^stun:/);
  });

  it('người khác không xem được phiên', async () => {
    const owner = await createCandidate();
    const stranger = await createCandidate();
    const { sessionId } = await createSession(owner.userId);
    const res = await request(app).get(`${base(sessionId)}/status`).set('Authorization', stranger.authorization);
    expect([403, 404]).toContain(res.status);
  });
});

describe('POST/DELETE /interviews/:id/avatar/session', () => {
  it('chuyển SDP offer sang máy dựng hình và trả answer', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    const res = await request(app).post(`${base(sessionId)}/session`).set('Authorization', authorization).send(OFFER);
    expect(res.status).toBe(200);
    expect(res.body.data.answer.type).toBe('answer');
    expect(res.body.data.answer.sdp).toContain('a=mock-answer');
    expect(Object.keys(res.body.data)).toEqual(['answer']); // khong lo id phien ben may dung hinh
    expect(ops()).toEqual(['openSession']);
  });

  it('từ chối phiên kiểu bài thi (STANDARD) và phiên đã kết thúc', async () => {
    const { userId, authorization } = await createCandidate();
    const standard = await createSession(userId, { strategy: 'STANDARD' });
    const done = await createSession(userId, { status: 'COMPLETED' });
    for (const { sessionId } of [standard, done]) {
      const res = await request(app).post(`${base(sessionId)}/session`).set('Authorization', authorization).send(OFFER);
      expect(res.status).toBe(409);
    }
    expect(ops()).toEqual([]);
  });

  it('từ chối SDP không hợp lệ hoặc thừa trường', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    const bad = [{ type: 'answer', sdp: OFFER.sdp }, { type: 'offer', sdp: 'hello' }, { ...OFFER, avatarId: 'x' }];
    for (const body of bad) {
      const res = await request(app).post(`${base(sessionId)}/session`).set('Authorization', authorization).send(body);
      expect(res.status).toBe(400);
    }
  });

  it('mở lại thì đóng kết nối cũ (không để phiên "ma" trên máy dựng hình)', async () => {
    const { userId, authorization } = await createCandidate();
    const first = await createSession(userId);
    const second = await createSession(userId);
    await request(app).post(`${base(first.sessionId)}/session`).set('Authorization', authorization).send(OFFER);
    await request(app).post(`${base(second.sessionId)}/session`).set('Authorization', authorization).send(OFFER);
    expect(ops()).toEqual(['openSession', 'closeSession', 'openSession']);
  });

  it('DELETE đóng kết nối; gọi lần hai không lỗi', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    await request(app).post(`${base(sessionId)}/session`).set('Authorization', authorization).send(OFFER);
    const closed = await request(app).delete(`${base(sessionId)}/session`).set('Authorization', authorization);
    expect(closed.status).toBe(200);
    expect(closed.body.data).toEqual({ closed: true });
    const again = await request(app).delete(`${base(sessionId)}/session`).set('Authorization', authorization);
    expect(again.body.data).toEqual({ closed: false });
    expect(ops()).toEqual(['openSession', 'closeSession']);
  });

  it('máy dựng hình không gọi được → 503 AVATAR_UNAVAILABLE', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    MockAvatarRenderer.failNext = 'UNREACHABLE';
    const res = await request(app).post(`${base(sessionId)}/session`).set('Authorization', authorization).send(OFFER);
    expect(res.status).toBe(503);
    expect(res.body.error?.code ?? res.body.code).toBe('AVATAR_UNAVAILABLE');
  });
});

describe('POST /interviews/:id/avatar/speak', () => {
  async function openCall() {
    const user = await createCandidate();
    const ids = await createSession(user.userId);
    await request(app).post(`${base(ids.sessionId)}/session`).set('Authorization', user.authorization).send(OFFER);
    MockAvatarRenderer.calls = [];
    return { ...user, ...ids };
  }

  it('đọc câu đang hỏi: lời dẫn + câu hỏi theo ngôn ngữ của phiên', async () => {
    const { sessionId, questionId, authorization } = await openCall();
    const res = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    expect(res.status).toBe(200);
    expect(res.body.data.durationMs).toBeGreaterThan(0);
    const question = await InterviewQuestionModel.findById(questionId).lean();
    const expected = `${question!.interviewerLead!.vi} ${question!.content.vi}`;
    expect(MockTextToSpeechProvider.synthesized).toEqual([{ language: 'VI', textLength: expected.length }]);
    expect(MockAvatarRenderer.calls).toHaveLength(1);
    expect(MockAvatarRenderer.calls[0]).toMatchObject({ op: 'speak' });
    expect(MockAvatarRenderer.calls[0].audioBytes).toBeGreaterThan(44);
  });

  it('đọc lại cùng câu thì dùng giọng đã tạo (không gọi TTS lần hai)', async () => {
    const { sessionId, questionId, authorization } = await openCall();
    await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    expect(MockTextToSpeechProvider.synthesized).toHaveLength(1);
    expect(ops()).toEqual(['speak', 'speak']);
  });

  it('chọn tiếng Anh khi client yêu cầu', async () => {
    const { sessionId, questionId, authorization } = await openCall();
    const res = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId, language: 'EN' });
    expect(res.status).toBe(200);
    expect(MockTextToSpeechProvider.synthesized[0].language).toBe('EN');
  });

  it('không đọc câu không phải câu đang hỏi, không nhận văn bản tuỳ ý', async () => {
    const { sessionId, otherQuestionId, questionId, authorization } = await openCall();
    const other = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId: otherQuestionId });
    expect(other.status).toBe(409);
    const freeText = await request(app)
      .post(`${base(sessionId)}/speak`)
      .set('Authorization', authorization)
      .send({ questionId, text: 'Nói gì đó tuỳ ý' });
    expect(freeText.status).toBe(400);
    expect(ops()).toEqual([]);
  });

  it('chưa mở kết nối video → 409 AVATAR_SESSION_NOT_OPEN', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('AVATAR_SESSION_NOT_OPEN');
  });

  it('máy dựng hình mất phiên → 409 để client mở lại; máy tắt → 503 để client dùng chế độ dự phòng', async () => {
    const { sessionId, questionId, authorization } = await openCall();
    MockAvatarRenderer.failNext = 'SESSION_NOT_FOUND';
    const lost = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    expect(lost.status).toBe(409);
    expect(JSON.stringify(lost.body)).toContain('AVATAR_SESSION_NOT_OPEN');

    await request(app).post(`${base(sessionId)}/session`).set('Authorization', authorization).send(OFFER);
    MockAvatarRenderer.failNext = 'UNREACHABLE';
    const down = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    expect(down.status).toBe(503);
    expect(JSON.stringify(down.body)).toContain('AVATAR_UNAVAILABLE');
  });

  it('interrupt chuyển lệnh ngắt lời sang máy dựng hình', async () => {
    const { sessionId, authorization } = await openCall();
    const res = await request(app).post(`${base(sessionId)}/interrupt`).set('Authorization', authorization).send({});
    expect(res.status).toBe(200);
    expect(ops()).toEqual(['interrupt']);
  });

  it('nod (C5b): gật một lần; gọi lại ngay trong 3 giây thì bỏ qua, không gọi máy dựng hình', async () => {
    const { sessionId, authorization } = await openCall();
    const first = await request(app).post(`${base(sessionId)}/nod`).set('Authorization', authorization).send({});
    expect(first.status).toBe(200);
    expect(first.body.data).toEqual({ nodded: true });
    const again = await request(app).post(`${base(sessionId)}/nod`).set('Authorization', authorization).send({});
    expect(again.body.data).toEqual({ nodded: false });
    expect(ops()).toEqual(['nod']);
  });

  it('nod lỗi (máy dựng hình tắt / bản cũ chưa có /nod) → 200 nodded=false, không 503, đọc câu hỏi vẫn chạy', async () => {
    const { sessionId, questionId, authorization } = await openCall();
    MockAvatarRenderer.failNext = 'UNREACHABLE';
    const res = await request(app).post(`${base(sessionId)}/nod`).set('Authorization', authorization).send({});
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ nodded: false });
    const speak = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId });
    expect(speak.status).toBe(200);
  });

  it('CLOSE-1: FAREWELL đọc lời cuối đã lưu ở câu kết vừa trả lời, kể cả khi phiên đã sang chấm điểm', async () => {
    const { sessionId, questionId, authorization } = await openCall();
    const reply = { vi: 'Cảm ơn bạn đã dành thời gian cho buổi phỏng vấn hôm nay.', en: 'Thank you for your time today.' };
    // Câu đang hỏi (chưa phải câu kết / chưa có lời cuối) → 409.
    const notClosing = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId, part: 'FAREWELL' });
    expect(notClosing.status).toBe(409);
    await InterviewQuestionModel.updateOne(
      { _id: questionId },
      { $set: { kind: 'CLOSING', answeredAt: new Date(), interviewerReply: { ...reply, source: 'TEMPLATE' } } }
    );
    await InterviewSessionModel.updateOne({ _id: sessionId }, { $set: { status: 'EVALUATING', 'conversation.currentQuestionId': null } });
    const res = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId, part: 'FAREWELL' });
    expect(res.status).toBe(200);
    expect(MockTextToSpeechProvider.synthesized).toEqual([{ language: 'VI', textLength: reply.vi.length }]);
    expect(ops()).toEqual(['speak']);
    // Trả lời đã lâu (quá 5 phút) → không đọc nữa.
    await InterviewQuestionModel.updateOne({ _id: questionId }, { $set: { answeredAt: new Date(Date.now() - 10 * 60 * 1000) } });
    const late = await request(app).post(`${base(sessionId)}/speak`).set('Authorization', authorization).send({ questionId, part: 'FAREWELL' });
    expect(late.status).toBe(409);
  });

  it('nod khi chưa mở kết nối video → 409', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    const res = await request(app).post(`${base(sessionId)}/nod`).set('Authorization', authorization).send({});
    expect(res.status).toBe(409);
  });
});
