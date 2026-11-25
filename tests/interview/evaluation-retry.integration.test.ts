// Tác dụng: Kiểm thử C1 (25/11/2026): chấm điểm lỗi không làm mất buổi phỏng vấn — phiên FAILED giữ bản nộp
//   + điểm sơ bộ 0 token; POST /interviews/:id/evaluation/retry chấm lại bằng chính bản nộp cũ → COMPLETED.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'c1_retry_access_secret_at_least_32_characters_long';
  process.env.JWT_REFRESH_SECRET = 'c1_retry_refresh_secret_at_least_32_characters_long';
  process.env.PASSWORD_RESET_SECRET = 'c1_retry_password_reset_secret_at_least_32_chars';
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
import { AiProviderContractError } from '../../src/services/ai/provider-errors';
import { IEventPublisher } from '../../src/domain/events/IEventPublisher';
import { MAX_EVALUATION_RETRIES_PER_DAY } from '../../src/domain/interview/constants';
import { ScriptedAiProvider, evaluationUsage, validEvaluation } from '../helpers/ScriptedAiProvider';
import { PROMPT_VERSION } from '../../src/services/ai/prompt-security';

class FakeEvents implements IEventPublisher {
  published: Array<{ event: string; payload: any }> = [];
  publish(event: string, payload: any): void { this.published.push({ event, payload }); }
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

const KEY_POINTS = [
  { id: 'KP-1', label: { en: 'Explains event loop phases', vi: 'Giải thích các pha event loop' }, weight: 0.6, required: true, aliases: ['event loop'] },
  { id: 'KP-2', label: { en: 'Mentions microtask queue', vi: 'Nhắc hàng đợi microtask' }, weight: 0.4, required: false, aliases: ['microtask'] },
];

async function setup() {
  const owner = await User.create({
    email: `c1-${new mongoose.Types.ObjectId()}@example.com`,
    passwordHash: 'test-only-hash',
    fullName: 'C1 Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    credentialVersion: 0,
  });
  const token = generateAuthTokens(owner._id.toString(), 'CANDIDATE').accessToken;
  const interview = await InterviewSessionModel.create({
    userId: owner._id.toString(),
    status: 'IN_PROGRESS',
    version: 0,
    rubricVersion: 2,
    submissionVersion: 0,
    setupData: { jobPosition: 'Engineer', level: 'Intern', techStacks: ['TypeScript'] },
  });
  const questions = await InterviewQuestionModel.insertMany(
    Array.from({ length: 5 }, (_, i) => ({
      sessionId: interview._id,
      order: i + 1,
      difficulty: 2,
      content: { en: `Question ${i + 1}`, vi: `Câu hỏi ${i + 1}` },
      expectedKeyPoints: KEY_POINTS,
      answerVersion: 0,
    }))
  );
  return { owner, token, interview, questions };
}

const submitBody = (questions: Array<{ _id: unknown }>) => ({
  expectedVersion: 0,
  answers: questions.map((q, i) =>
    i === 4
      ? { questionId: String(q._id), state: 'SKIPPED' }
      : {
          questionId: String(q._id),
          state: 'ANSWERED',
          candidateAnswer: i === 0
            ? 'Tôi giải thích event loop và microtask queue trong dự án 2023 của mình, có ví dụ cụ thể về promise.'
            : `Câu trả lời ${i + 1}`,
        }
  ),
});

const retry = (token: string, id: string, expectedVersion: number, key: string) =>
  request(app)
    .post(`/api/v1/interviews/${id}/evaluation/retry`)
    .set('Authorization', `Bearer ${token}`)
    .set('Idempotency-Key', key)
    .send({ expectedVersion });

const processorWith = (provider: ScriptedAiProvider) =>
  new InterviewOperationProcessor(provider, new FakeEvents(), {} as any, {});

async function submitAndFail(token: string, interviewId: string, questions: Array<{ _id: unknown }>) {
  const submitted = await request(app)
    .post(`/api/v1/interviews/${interviewId}/submit`)
    .set('Authorization', `Bearer ${token}`)
    .set('Idempotency-Key', 'c1-submit-key-000001')
    .send(submitBody(questions));
  expect(submitted.status).toBe(202);
  // Output AI sai khuon -> loi khong thu lai -> FAILED ngay lan dau.
  const failing = new ScriptedAiProvider([], [new AiProviderContractError()]);
  await processorWith(failing).process(submitted.body.data.operationId, 'SUBMIT_ANSWERS');
  return InterviewSessionModel.findById(interviewId).lean();
}

describe('C1: chấm điểm lỗi có thể phục hồi', () => {
  it('AI lỗi → FAILED (EVALUATION) + điểm sơ bộ, câu trả lời vẫn còn; chấm lại → COMPLETED, bỏ điểm sơ bộ', async () => {
    const { token, interview, questions } = await setup();
    const failed = await submitAndFail(token, interview._id.toString(), questions);

    expect(failed).toMatchObject({ status: 'FAILED', failedStage: 'EVALUATION' });
    expect(failed!.provisionalEvaluation).toBeTruthy();
    const items = failed!.provisionalEvaluation!.items;
    expect(items).toHaveLength(5);
    // Cau 1 trung ca 2 y chinh -> diem cao nhat; cau bo qua -> 0, SKIPPED.
    expect(items[0].score).toBeGreaterThan(items[1].score);
    expect(items[4]).toMatchObject({ score: 0, quality: 'SKIPPED' });
    expect(await UserQuotaLedgerModel.countDocuments({ status: 'RELEASED' })).toBe(1);

    // API tra ve failedStage + diem so bo cho client.
    const view = await request(app).get(`/api/v1/interviews/${interview._id}`).set('Authorization', `Bearer ${token}`);
    expect(view.body.data.failedStage).toBe('EVALUATION');
    expect(view.body.data.provisionalEvaluation.items).toHaveLength(5);

    const accepted = await retry(token, interview._id.toString(), failed!.version, 'c1-retry-key-0000001');
    expect(accepted.status).toBe(202);
    const evaluating = await InterviewSessionModel.findById(interview._id).lean();
    expect(evaluating).toMatchObject({ status: 'EVALUATING', failedStage: null, version: failed!.version + 1 });

    // Ban nop moi la ban sao cua ban cu (nguoi dung khong nhap lai).
    const submissions = await InterviewSubmissionModel.find({ sessionId: interview._id }).sort({ submissionVersion: 1 }).lean();
    expect(submissions.map((s) => s.status)).toEqual(['FAILED', 'ACCEPTED']);
    expect(submissions[1].answers.map((a) => a.candidateAnswer ?? null)).toEqual(submissions[0].answers.map((a) => a.candidateAnswer ?? null));

    // AI lan nay chay tot: diem cau 6/7/6/7 + cau bo qua (bi ep 0) -> tong 5,2; 4 chieu 5 -> khop (H2).
    const healthy = new ScriptedAiProvider([], [
      (providerQuestions: any[]) => ({
        data: {
          ...validEvaluation(providerQuestions),
          evaluations: providerQuestions.map((q: any, i: number) => ({
            questionId: q._id?.toString() || q.id,
            feedback: { en: `Feedback ${i + 1}`, vi: `Nhận xét ${i + 1}` },
            score: [6, 7, 6, 7, 9][i],
          })),
          dimensions: validEvaluation(providerQuestions).dimensions.map((d) => ({ ...d, score: 5 })),
        },
        audit: evaluationUsage,
      }),
    ]);
    await processorWith(healthy).process(accepted.body.data.operationId, 'SUBMIT_ANSWERS');
    const done = await InterviewSessionModel.findById(interview._id).lean();
    expect({ status: done!.status, code: done!.safeErrorCode, stage: done!.failedStage }).toEqual({ status: 'COMPLETED', code: null, stage: null });
    expect(done!.provisionalEvaluation ?? null).toBeNull();
    expect(done!.overallScore).toBe(5.2);
    // M1: ket qua cham truy vet duoc ve phien ban prompt cham diem that trong code.
    expect(done!.aiPromptVersions?.evaluation).toBe(PROMPT_VERSION);
    expect(healthy.evaluateCalls).toBe(1);
  });

  it('gửi lại cùng Idempotency-Key → cùng biên nhận, không tạo lệnh thứ hai', async () => {
    const { token, interview, questions } = await setup();
    const failed = await submitAndFail(token, interview._id.toString(), questions);
    const first = await retry(token, interview._id.toString(), failed!.version, 'c1-retry-key-same-01');
    const again = await retry(token, interview._id.toString(), failed!.version, 'c1-retry-key-same-01');
    expect(again.status).toBe(202);
    expect(again.body.data.operationId).toBe(first.body.data.operationId);
    expect(again.body.data.replayed).toBe(true);
    expect(await OperationRecordModel.countDocuments({ route: '/api/v1/interviews/:id/evaluation/retry' })).toBe(1);
  });

  it('từ chối: phiên không lỗi chấm (409), sai version (409), người khác (403)', async () => {
    const { token, interview, questions } = await setup();
    const notFailed = await retry(token, interview._id.toString(), 0, 'c1-retry-key-state-01');
    expect(notFailed.status).toBe(409);
    expect(notFailed.body.code).toBe('EVALUATION_NOT_RETRYABLE');

    const failed = await submitAndFail(token, interview._id.toString(), questions);
    const stale = await retry(token, interview._id.toString(), failed!.version - 1, 'c1-retry-key-stale-01');
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('STATE_CONFLICT');

    const other = await setup();
    const foreign = await retry(other.token, interview._id.toString(), failed!.version, 'c1-retry-key-foreign1');
    expect(foreign.status).toBe(403);
    expect(foreign.body.code).toBe('AUTH_FORBIDDEN');
  });

  it(`tối đa ${MAX_EVALUATION_RETRIES_PER_DAY} lần chấm lại / 24 giờ → 429 EVALUATION_RETRY_LIMIT`, async () => {
    const { token, interview, questions } = await setup();
    await submitAndFail(token, interview._id.toString(), questions);
    for (let attempt = 1; attempt <= MAX_EVALUATION_RETRIES_PER_DAY; attempt++) {
      const current = await InterviewSessionModel.findById(interview._id).lean();
      const accepted = await retry(token, interview._id.toString(), current!.version, `c1-retry-limit-key-${attempt}`);
      expect(accepted.status).toBe(202);
      await processorWith(new ScriptedAiProvider([], [new AiProviderContractError()]))
        .process(accepted.body.data.operationId, 'SUBMIT_ANSWERS');
    }
    const current = await InterviewSessionModel.findById(interview._id).lean();
    expect(current).toMatchObject({ status: 'FAILED', failedStage: 'EVALUATION' });
    const blocked = await retry(token, interview._id.toString(), current!.version, 'c1-retry-limit-key-over');
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('EVALUATION_RETRY_LIMIT');
  });
});
