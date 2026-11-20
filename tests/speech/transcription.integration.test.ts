// Tác dụng: Kiểm thử API chuyển giọng nói thành chữ.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'stt_integration_access_secret_key_at_least_32_chars12';
  process.env.JWT_REFRESH_SECRET = 'stt_integration_refresh_secret_key_at_least_32_chars34';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
  process.env.DAILY_STT_QUOTA = '3';
  process.env.STT_MAX_AUDIO_BYTES = '65536';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import SkillNode from '../../src/models/skill-node.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { AiSettingsModel, AI_SETTINGS_KEY } from '../../src/models/ai-settings.model';
import SttQuota from '../../src/models/stt-quota.model';
import { ApiRateLimitModel as ApiRateLimit } from '../../src/models/api-rate-limit.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockSpeechToTextProvider } from '../../src/services/speech/providers/MockSpeechToTextProvider';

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
  await Promise.all([
    User.deleteMany({}),
    SkillNode.deleteMany({}),
    InterviewSessionModel.deleteMany({}),
    InterviewQuestionModel.deleteMany({}),
    AiSettingsModel.deleteMany({}),
    SttQuota.deleteMany({}),
    ApiRateLimit.deleteMany({}),
  ]);
});

const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2048, 7)]);
const PDF = Buffer.from('%PDF-1.7\nnot really audio', 'binary');
const EMPTY_SPEECH = Buffer.concat([WEBM, Buffer.from('__EMPTY__')]);

let emailSeq = 0;
async function createCandidate() {
  emailSeq += 1;
  const user = await User.create({
    email: `stt-candidate-${emailSeq}@example.com`,
    passwordHash: 'not-used',
    fullName: 'Stt Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return { userId: user._id.toString(), authorization: `Bearer ${accessToken}` };
}

async function createSession(userId: string, options: { status?: string } = {}) {
  const redis = await SkillNode.create({ code: 'REDIS', name: { en: 'Redis', vi: 'Redis' }, kind: 'TOOL' });
  const session = await InterviewSessionModel.create({
    userId,
    status: options.status ?? 'IN_PROGRESS',
    version: 2,
    setupData: { language: 'VI', strategy: 'ADAPTIVE' },
  });
  const question = await InterviewQuestionModel.create({
    sessionId: session._id,
    ownerId: userId,
    order: 1,
    difficulty: 2,
    kind: 'MAIN',
    content: { en: 'How do you cache data?', vi: 'Bạn cache dữ liệu thế nào?' },
    skillIds: [redis._id],
    expectedKeyPoints: [
      { id: 'kp-1', label: { en: 'Uses a TTL', vi: 'Dùng TTL' }, weight: 1, required: true, aliases: ['TTL', 'cache invalidation'] },
    ],
    askedAt: new Date(),
  });
  await InterviewSessionModel.updateOne(
    { _id: session._id },
    {
      $set: {
        conversation: {
          stage: 'MAIN',
          plan: [],
          currentQuestionId: question._id.toString(),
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
  return { sessionId: session._id.toString(), questionId: question._id.toString() };
}

function transcribe(
  sessionId: string,
  authorization: string,
  fields: { questionId: string; durationMs?: string; language?: string },
  audio: { buffer: Buffer; contentType: string; filename?: string } = { buffer: WEBM, contentType: 'audio/webm' }
) {
  const req = request(app)
    .post(`/api/v1/interviews/${sessionId}/transcribe`)
    .set('Authorization', authorization)
    .field('questionId', fields.questionId)
    .field('durationMs', fields.durationMs ?? '4000');
  if (fields.language) req.field('language', fields.language);
  return req.attach('audio', audio.buffer, { filename: audio.filename ?? 'answer.webm', contentType: audio.contentType });
}

describe('POST /interviews/:id/transcribe (P4-21)', () => {
  it('200: tra ban chu da trim, gui goi y thuat ngu va ngon ngu cho provider', async () => {
    const spy = vi.spyOn(MockSpeechToTextProvider.prototype, 'transcribe').mockResolvedValue({
      text: '  Em dùng   Redis với TTL  ',
      provider: 'mock',
      model: 'mock-stt',
    });
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);

    const res = await transcribe(sessionId, authorization, { questionId, language: 'EN' }).expect(200);

    expect(res.body.data).toEqual({ transcript: 'Em dùng Redis với TTL', language: 'EN', provider: 'mock', truncated: false });
    const input = spy.mock.calls[0][0];
    expect(input.language).toBe('EN');
    expect(input.mimeType).toBe('audio/webm');
    expect(input.hints).toEqual(expect.arrayContaining(['Redis', 'TTL']));
    expect(Buffer.isBuffer(input.audio)).toBe(true);
  });

  it('mac dinh ngon ngu theo setupData cua phien', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }).expect(200);
    expect(res.body.data.language).toBe('VI');
    expect(res.body.data.transcript.length).toBeGreaterThan(0);
  });

  it('415: file PDF gia dang .webm bi tu choi theo magic bytes', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }, { buffer: PDF, contentType: 'audio/webm' }).expect(415);
    expect(res.body.code ?? res.body.error?.code).toBe('UNSUPPORTED_AUDIO_TYPE');
  });

  it('415: mimetype khong phai audio bi chan ngay o multer', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }, { buffer: PDF, contentType: 'application/pdf', filename: 'cv.pdf' }).expect(415);
    expect(res.body.code ?? res.body.error?.code).toBe('UNSUPPORTED_AUDIO_TYPE');
  });

  it('413: audio vuot STT_MAX_AUDIO_BYTES', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const big = Buffer.concat([WEBM, Buffer.alloc(70_000, 1)]);
    const res = await transcribe(sessionId, authorization, { questionId }, { buffer: big, contentType: 'audio/webm' }).expect(413);
    expect(res.body.code ?? res.body.error?.code).toBe('UPLOAD_TOO_LARGE');
  });

  it('409: questionId khong phai cau hien tai', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId: new mongoose.Types.ObjectId().toString() }).expect(409);
    expect(res.body.code ?? res.body.error?.code).toBe('STATE_CONFLICT');
  });

  it('409: phien khong con IN_PROGRESS', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId, { status: 'COMPLETED' });
    await transcribe(sessionId, authorization, { questionId }).expect(409);
  });

  it('403: khong duoc chuyen chu cho phien cua nguoi khac', async () => {
    const owner = await createCandidate();
    const other = await createCandidate();
    const { sessionId, questionId } = await createSession(owner.userId);
    await transcribe(sessionId, other.authorization, { questionId }).expect(403);
  });

  it('429: het han muc ngay (DAILY_STT_QUOTA=3)', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    for (let i = 0; i < 3; i += 1) {
      await transcribe(sessionId, authorization, { questionId }).expect(200);
    }
    const res = await transcribe(sessionId, authorization, { questionId }).expect(429);
    expect(res.body.code ?? res.body.error?.code).toBe('STT_QUOTA_EXCEEDED');
  });

  it('422: khong nghe thay loi noi -> STT_EMPTY va tra lai han muc', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }, { buffer: EMPTY_SPEECH, contentType: 'audio/webm' }).expect(422);
    expect(res.body.code ?? res.body.error?.code).toBe('STT_EMPTY');
    const ledger = await SttQuota.findOne({ userId }).lean();
    expect(ledger?.used ?? 0).toBe(0);
  });

  it('503: provider loi -> STT_UNAVAILABLE, ghi nhan loi vao circuit va tra lai han muc', async () => {
    vi.spyOn(MockSpeechToTextProvider.prototype, 'transcribe').mockRejectedValue(Object.assign(new Error('boom'), { status: 503 }));
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }).expect(503);
    expect(res.body.code ?? res.body.error?.code).toBe('STT_UNAVAILABLE');
    const settings = await AiSettingsModel.findOne({ key: AI_SETTINGS_KEY }).lean();
    expect(settings?.providerCircuitState.find((s) => s.operation === 'transcribe')?.consecutiveFailures).toBe(1);
    const ledger = await SttQuota.findOne({ userId }).lean();
    expect(ledger?.used ?? 0).toBe(0);
  });

  it('503: circuit dang mo thi khong goi provider', async () => {
    const spy = vi.spyOn(MockSpeechToTextProvider.prototype, 'transcribe');
    await AiSettingsModel.create({
      key: AI_SETTINGS_KEY,
      dailyTokenCeiling: 0,
      providerCircuitState: [
        { operation: 'transcribe', status: 'OPEN', consecutiveFailures: 3, openedAt: new Date(), nextRetryAt: new Date(Date.now() + 60_000) },
      ],
    });
    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }).expect(503);
    expect(res.body.code ?? res.body.error?.code).toBe('STT_UNAVAILABLE');
    expect(spy).not.toHaveBeenCalled();
  });

  it('multipart van bi chan o route khac (regex khong mo qua rong)', async () => {
    const { userId, authorization } = await createCandidate();
    const { sessionId } = await createSession(userId);
    await request(app)
      .post(`/api/v1/interviews/${sessionId}/turns`)
      .set('Authorization', authorization)
      .set('Idempotency-Key', 'turn-key-0000001')
      .field('questionId', 'x')
      .expect(415);
  });

  it('khong log noi dung loi noi (canary)', async () => {
    const CANARY = 'CANARY_SPEECH_91be4d2f';
    vi.spyOn(MockSpeechToTextProvider.prototype, 'transcribe').mockResolvedValue({
      text: `Em làm dự án nội bộ mã ${CANARY} dùng Redis`,
      provider: 'mock',
      model: 'mock-stt',
    });
    const lines: string[] = [];
    const capture = (stream: NodeJS.WriteStream) => {
      const original = stream.write.bind(stream);
      vi.spyOn(stream, 'write').mockImplementation(((chunk: any, ...rest: any[]) => {
        lines.push(typeof chunk === 'string' ? chunk : chunk.toString());
        return original(chunk, ...(rest as []));
      }) as typeof stream.write);
    };
    capture(process.stdout);
    capture(process.stderr);
    (['log', 'info', 'warn', 'error', 'debug'] as const).forEach((method) => {
      const original = console[method].bind(console);
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
        original(...(args as []));
      });
    });

    const { userId, authorization } = await createCandidate();
    const { sessionId, questionId } = await createSession(userId);
    const res = await transcribe(sessionId, authorization, { questionId }).expect(200);
    vi.restoreAllMocks();

    expect(res.body.data.transcript).toContain(CANARY);
    expect(lines.join('')).not.toContain(CANARY);
  });
});
