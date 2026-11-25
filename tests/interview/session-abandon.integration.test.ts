// Tác dụng: Kiểm thử M2 (25/11/2026): bỏ phiên (POST /interviews/:id/abandon → ABANDONED), kết thúc sớm và chấm phần
//   đã trả lời (evaluateAnswered, phiên hội thoại ≥ 2 câu chính), chống gửi lặp, và job đóng phiên không hoạt động.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'm2_abandon_access_secret_at_least_32_characters_long';
  process.env.JWT_REFRESH_SECRET = 'm2_abandon_refresh_secret_at_least_32_characters_long';
  process.env.PASSWORD_RESET_SECRET = 'm2_abandon_password_reset_secret_at_least_32_chars';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { OperationRecordModel } from '../../src/models/operation-record.model';
import { OutboxEventModel } from '../../src/models/outbox-event.model';
import { InterviewSubmissionModel } from '../../src/models/interview-submission.model';
import { InterviewEvaluationResultModel } from '../../src/models/interview-evaluation-result.model';
import { UserQuotaLedgerModel } from '../../src/models/user-quota-ledger.model';
import { ProviderUsageAttemptModel } from '../../src/models/provider-usage-attempt.model';
import { generateAuthTokens } from '../../src/utils/token';
import { InterviewOperationProcessor } from '../../src/services/interview/InterviewOperationProcessor';
import { InterviewAbandonmentService } from '../../src/services/interview/InterviewAbandonmentService';
import { InterviewInactivityJobHandler } from '../../src/domain/jobs/handlers/InterviewInactivityJobHandler';
import { IEventPublisher } from '../../src/domain/events/IEventPublisher';
import { createLogger } from '../../src/infrastructure/logging/logger';
import { ScriptedAiProvider, evaluationUsage, validEvaluation } from '../helpers/ScriptedAiProvider';

class FakeEvents implements IEventPublisher {
  publish(): void {}
  subscribe(): void {}
  unsubscribe(): void {}
}

const models = [
  User, InterviewSessionModel, InterviewQuestionModel, OperationRecordModel, OutboxEventModel,
  InterviewSubmissionModel, InterviewEvaluationResultModel, UserQuotaLedgerModel, ProviderUsageAttemptModel,
];
let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  await Promise.all(models.map((model) => model.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});
beforeEach(async () => {
  await Promise.all(models.map((model) => model.deleteMany({})));
});

const HOUR_MS = 60 * 60 * 1000;

async function makeOwner() {
  const owner = await User.create({
    email: `m2-${new mongoose.Types.ObjectId()}@example.com`,
    passwordHash: 'test-only-hash',
    fullName: 'M2 Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    credentialVersion: 0,
  });
  return { owner, token: generateAuthTokens(owner._id.toString(), 'CANDIDATE').accessToken };
}

// Phien bai thi 5 cau (khong co conversation).
async function examSession(userId: string, status = 'IN_PROGRESS') {
  const interview = await InterviewSessionModel.create({
    userId,
    status,
    version: 3,
    submissionVersion: 0,
    setupData: { jobPosition: 'Engineer', level: 'Intern', techStacks: ['TypeScript'] },
  });
  await InterviewQuestionModel.insertMany(
    Array.from({ length: 5 }, (_, i) => ({
      sessionId: interview._id,
      order: i + 1,
      difficulty: 2,
      content: { en: `Question ${i + 1}`, vi: `Câu hỏi ${i + 1}` },
      answerVersion: 0,
    }))
  );
  return interview;
}

// Phien hoi thoai: `answeredMains` cau chinh da tra loi (+ 1 cau noi tiep da tra loi) va 1 cau chinh dang hoi do.
async function conversationSession(userId: string, answeredMains: number) {
  const interview = await InterviewSessionModel.create({
    userId,
    status: 'IN_PROGRESS',
    version: 5,
    submissionVersion: 0,
    setupData: { jobPosition: 'Engineer', level: 'Intern', techStacks: ['TypeScript'], strategy: 'ADAPTIVE' },
    conversation: { stage: 'MAIN', plan: [], currentQuestionId: null, mainAsked: answeredMains + 1 },
  });
  const docs: any[] = [];
  let order = 1;
  for (let i = 0; i < answeredMains; i += 1) {
    docs.push({
      sessionId: interview._id, order: order++, difficulty: 2, kind: 'MAIN', phase: 'JD_TECHNICAL',
      content: { en: `Main ${i + 1}`, vi: `Câu chính ${i + 1}` },
      candidateAnswer: `Trả lời câu chính ${i + 1} về event loop`, answeredAt: new Date(), answerVersion: 1,
    });
    if (i === 0) {
      docs.push({
        sessionId: interview._id, order: order++, difficulty: 2, kind: 'FOLLOW_UP', phase: 'JD_TECHNICAL',
        content: { en: 'Follow up', vi: 'Hỏi nối tiếp' },
        candidateAnswer: 'Trả lời câu nối tiếp', answeredAt: new Date(), answerVersion: 1,
      });
    }
  }
  docs.push({
    sessionId: interview._id, order: order++, difficulty: 2, kind: 'MAIN', phase: 'SCENARIO',
    content: { en: 'Current', vi: 'Câu đang hỏi' }, answeredAt: null, answerVersion: 0,
  });
  const questions = await InterviewQuestionModel.insertMany(docs);
  const current = questions[questions.length - 1];
  await InterviewSessionModel.updateOne({ _id: interview._id }, { $set: { 'conversation.currentQuestionId': current._id.toString() } });
  return { interview: (await InterviewSessionModel.findById(interview._id))!, questions, current };
}

const abandon = (token: string, id: string, body: Record<string, unknown>, key = 'm2-abandon-key-000001') =>
  request(app)
    .post(`/api/v1/interviews/${id}/abandon`)
    .set('Authorization', `Bearer ${token}`)
    .set('Idempotency-Key', key)
    .send(body);

describe('M2: bỏ phiên / kết thúc sớm', () => {
  it('bỏ phiên đang phỏng vấn → ABANDONED + mốc retention; gửi lặp cùng khoá trả lại kết quả cũ; không trả lời tiếp được', async () => {
    const { owner, token } = await makeOwner();
    const interview = await examSession(owner._id.toString());

    const first = await abandon(token, interview._id.toString(), { expectedVersion: 3 });
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({ status: 'ABANDONED', version: 4, endedEarly: false, replayed: false });

    const stored = await InterviewSessionModel.findById(interview._id).lean();
    expect(stored).toMatchObject({ status: 'ABANDONED', abandonReason: 'USER', version: 4, endedEarly: false });
    expect(stored!.abandonedAt).toBeInstanceOf(Date);
    expect(stored!.terminalAt).toBeInstanceOf(Date);
    expect(stored!.contentPurgeAt!.getTime() - stored!.terminalAt!.getTime()).toBe(30 * 24 * HOUR_MS);
    expect(await OperationRecordModel.countDocuments({ action: 'ABANDON_SESSION', status: 'SUCCEEDED' })).toBe(1);
    // Bo phien khong goi AI, khong giu cho quota.
    expect(await OutboxEventModel.countDocuments()).toBe(0);
    expect(await UserQuotaLedgerModel.countDocuments()).toBe(0);

    const replay = await abandon(token, interview._id.toString(), { expectedVersion: 3 });
    expect(replay.status).toBe(200);
    expect(replay.body.data).toMatchObject({ status: 'ABANDONED', version: 4, replayed: true });

    // Cung khoa, khac noi dung -> 409.
    const conflict = await abandon(token, interview._id.toString(), { expectedVersion: 3, evaluateAnswered: true });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe('IDEMPOTENCY_CONFLICT');

    // Khoa moi tren phien da bo -> 409 (trang thai cuoi).
    const again = await abandon(token, interview._id.toString(), { expectedVersion: 4 }, 'm2-abandon-key-000002');
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('INTERVIEW_NOT_ABANDONABLE');

    // Lich su loc duoc trang thai ABANDONED.
    const history = await request(app)
      .get('/api/v1/interviews/history?status=ABANDONED')
      .set('Authorization', `Bearer ${token}`);
    expect(history.status).toBe(200);
    expect(history.body.data.items).toHaveLength(1);
    expect(history.body.data.items[0]).toMatchObject({ status: 'ABANDONED', abandonReason: 'USER', endedEarly: false });
  });

  it('sai version → 409 STATE_CONFLICT; đang chấm (EVALUATING) → 409 INTERVIEW_NOT_ABANDONABLE; thiếu Idempotency-Key → 400', async () => {
    const { owner, token } = await makeOwner();
    const active = await examSession(owner._id.toString());
    const stale = await abandon(token, active._id.toString(), { expectedVersion: 2 });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('STATE_CONFLICT');

    const evaluating = await examSession(owner._id.toString(), 'EVALUATING');
    const busy = await abandon(token, evaluating._id.toString(), { expectedVersion: 3 }, 'm2-abandon-key-000003');
    expect(busy.status).toBe(409);
    expect(busy.body.code).toBe('INTERVIEW_NOT_ABANDONABLE');

    const noKey = await request(app)
      .post(`/api/v1/interviews/${active._id}/abandon`)
      .set('Authorization', `Bearer ${token}`)
      .send({ expectedVersion: 3 });
    expect(noKey.status).toBe(400);

    // Nguoi khac khong bo duoc phien.
    const stranger = await makeOwner();
    const forbidden = await abandon(stranger.token, active._id.toString(), { expectedVersion: 3 }, 'm2-abandon-key-000004');
    expect(forbidden.status).toBe(403);
    expect((await InterviewSessionModel.findById(active._id).lean())!.status).toBe('IN_PROGRESS');
  });

  it('kết thúc sớm phiên hội thoại 2 câu chính → chấm đúng các câu đã trả lời (bỏ câu đang hỏi) → COMPLETED, endedEarly, không vào analytics', async () => {
    const { owner, token } = await makeOwner();
    const { interview, questions, current } = await conversationSession(owner._id.toString(), 2);

    const accepted = await abandon(token, interview._id.toString(), { expectedVersion: 5, evaluateAnswered: true });
    expect(accepted.status).toBe(202);
    expect(accepted.body.data).toMatchObject({ status: 'EVALUATING', version: 6, endedEarly: true });

    const evaluating = await InterviewSessionModel.findById(interview._id).lean();
    expect(evaluating).toMatchObject({ status: 'EVALUATING', endedEarly: true });
    expect(evaluating!.conversation!.stage).toBe('DONE');
    const submission = await InterviewSubmissionModel.findOne({ sessionId: interview._id }).lean();
    const submittedIds = submission!.answers.map((a) => a.questionId.toString());
    // 2 cau chinh + 1 cau noi tiep da tra loi; cau dang hoi do KHONG duoc cham.
    expect(submittedIds).toHaveLength(3);
    expect(submittedIds).not.toContain(current._id.toString());
    expect(submittedIds).toEqual(questions.slice(0, 3).map((q) => q._id.toString()));
    expect(await OutboxEventModel.countDocuments({ eventType: 'INTERVIEW_EVALUATION_REQUESTED' })).toBe(1);

    const provider = new ScriptedAiProvider([], [
      (providerQuestions: any[]) => ({
        data: {
          ...validEvaluation(providerQuestions),
          evaluations: providerQuestions.map((q: any) => ({
            questionId: q._id?.toString() || q.id,
            feedback: { en: 'Feedback', vi: 'Nhận xét' },
            score: 6,
          })),
          dimensions: validEvaluation(providerQuestions).dimensions.map((d) => ({ ...d, score: 6 })),
        },
        audit: evaluationUsage,
      }),
    ]);
    await new InterviewOperationProcessor(provider, new FakeEvents(), {} as any, {}).process(
      accepted.body.data.operationId,
      'SUBMIT_ANSWERS'
    );
    const done = await InterviewSessionModel.findById(interview._id).lean();
    expect(done).toMatchObject({ status: 'COMPLETED', overallScore: 6, endedEarly: true });

    // Phien ket thuc som khong so sanh duoc voi phien du 5 cau -> khong tinh vao analytics.
    const analytics = await request(app).get('/api/v1/interviews/analytics').set('Authorization', `Bearer ${token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.summary.totalCompleted).toBe(0);
  });

  it('kết thúc sớm khi mới trả lời 1 câu chính hoặc với phiên bài thi → 409 EARLY_EVALUATION_NOT_ALLOWED, phiên giữ nguyên', async () => {
    const { owner, token } = await makeOwner();
    const { interview } = await conversationSession(owner._id.toString(), 1);
    const tooFew = await abandon(token, interview._id.toString(), { expectedVersion: 5, evaluateAnswered: true });
    expect(tooFew.status).toBe(409);
    expect(tooFew.body.code).toBe('EARLY_EVALUATION_NOT_ALLOWED');
    expect((await InterviewSessionModel.findById(interview._id).lean())).toMatchObject({ status: 'IN_PROGRESS', version: 5 });
    // Transaction bi huy -> khong de lai lenh / ban nop / outbox.
    expect(await OperationRecordModel.countDocuments()).toBe(0);
    expect(await InterviewSubmissionModel.countDocuments()).toBe(0);

    const exam = await examSession(owner._id.toString());
    const notConversation = await abandon(token, exam._id.toString(), { expectedVersion: 3, evaluateAnswered: true }, 'm2-abandon-key-000005');
    expect(notConversation.status).toBe(409);
    expect(notConversation.body.code).toBe('EARLY_EVALUATION_NOT_ALLOWED');

    // Van bo phien (khong cham) duoc.
    const plain = await abandon(token, interview._id.toString(), { expectedVersion: 5 }, 'm2-abandon-key-000006');
    expect(plain.status).toBe(200);
    expect(plain.body.data.status).toBe('ABANDONED');
  });
});

describe('M2: job đóng phiên không hoạt động', () => {
  it('chỉ đóng phiên PENDING / IN_PROGRESS quá hạn; phiên mới hoạt động hoặc đã kết thúc giữ nguyên', async () => {
    const { owner } = await makeOwner();
    const userId = owner._id.toString();
    const stale = await examSession(userId);
    const stalePending = await examSession(userId, 'PENDING');
    const fresh = await examSession(userId);
    const staleCompleted = await examSession(userId, 'COMPLETED');
    const old = new Date(Date.now() - 30 * HOUR_MS);
    await InterviewSessionModel.collection.updateMany(
      { _id: { $in: [stale._id, stalePending._id, staleCompleted._id] } },
      { $set: { updatedAt: old } }
    );

    await new InterviewInactivityJobHandler(new InterviewAbandonmentService()).handle();

    const byId = async (id: unknown) => InterviewSessionModel.findById(id).lean();
    expect(await byId(stale._id)).toMatchObject({ status: 'ABANDONED', abandonReason: 'INACTIVE', version: 4 });
    expect(await byId(stalePending._id)).toMatchObject({ status: 'ABANDONED', abandonReason: 'INACTIVE' });
    expect(await byId(fresh._id)).toMatchObject({ status: 'IN_PROGRESS', abandonReason: null });
    expect(await byId(staleCompleted._id)).toMatchObject({ status: 'COMPLETED' });
  });

  it('CAS theo version: phiên vừa được trả lời (version đổi) trong lúc quét thì không bị đóng', async () => {
    const { owner } = await makeOwner();
    const session = await examSession(owner._id.toString());
    const old = new Date(Date.now() - 30 * HOUR_MS);
    await InterviewSessionModel.collection.updateOne({ _id: session._id }, { $set: { updatedAt: old } });

    const service = new InterviewAbandonmentService();
    const originalFind = InterviewSessionModel.find.bind(InterviewSessionModel);
    // Gia lap: job doc danh sach xong thi nguoi dung tra loi (version tang, updatedAt moi) truoc khi job CAS.
    const spy = vi.spyOn(InterviewSessionModel, 'find').mockImplementationOnce(((...args: any[]) => {
      const query = (originalFind as any)(...args);
      const exec = query.exec.bind(query);
      query.exec = async () => {
        const rows = await exec();
        await InterviewSessionModel.updateOne({ _id: session._id }, { $inc: { version: 1 } });
        return rows;
      };
      return query;
    }) as any);
    const expired = await service.expireInactive(24);
    spy.mockRestore();

    expect(expired).toBe(0);
    expect((await InterviewSessionModel.findById(session._id).lean())).toMatchObject({ status: 'IN_PROGRESS', version: 4 });
  });
});

describe('M2: log số đếm của job', () => {
  it('logger giữ các trường số đếm expired / deleted / contentEligible / recordEligible (trước đây bị lọc mất)', () => {
    const lines: string[] = [];
    const log = createLogger((line) => lines.push(line));
    log.info('interview.inactivity_sweep', { expired: 2 });
    log.info('retention.dry_run', { contentEligible: 3, recordEligible: 1 });
    log.info('account.deleted', { deleted: 17 });
    const parsed = lines.map((line) => JSON.parse(line));
    expect(parsed[0]).toMatchObject({ event: 'interview.inactivity_sweep', expired: 2 });
    expect(parsed[1]).toMatchObject({ contentEligible: 3, recordEligible: 1 });
    expect(parsed[2]).toMatchObject({ deleted: 17 });
  });
});
