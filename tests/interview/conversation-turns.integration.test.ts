// Tác dụng: Kiểm thử API phỏng vấn hội thoại theo lượt.
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '../../src/infrastructure/logging/logger';
import { probeFailureReason } from '../../src/services/conversation/ConversationService';
import { AppError } from '../../src/utils/AppError';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { QuestionSelectionService } from '../../src/services/selection/QuestionSelectionService';
import { UserSkillProfileService } from '../../src/services/selection/UserSkillProfileService';
import { CvGroundedQuestionBuilder } from '../../src/services/selection/CvGroundedQuestionBuilder';
import { AdaptivePlanner } from '../../src/services/selection/AdaptivePlanner';
import { AiAvailabilityService } from '../../src/services/ai/AiAvailabilityService';
import { QuestionBankItemRepository } from '../../src/repositories/question-bank-item.repository';
import { InterviewBlueprintRepository } from '../../src/repositories/interview-blueprint.repository';
import { CandidateProfileRepository } from '../../src/repositories/candidate-profile.repository';
import { JobRequirementProfileRepository } from '../../src/repositories/job-requirement-profile.repository';
import { FitAssessmentRepository } from '../../src/repositories/fit-assessment.repository';
import { SkillNodeRepository } from '../../src/repositories/skill-node.repository';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { DemonstratedSkillDetector } from '../../src/services/discovery/DemonstratedSkillDetector';
import { ConversationService } from '../../src/services/conversation/ConversationService';
import { InterviewOperationProcessor } from '../../src/services/interview/InterviewOperationProcessor';
import { InterviewWorkflowService } from '../../src/services/interview/InterviewWorkflowService';
import { IEventPublisher } from '../../src/domain/events/IEventPublisher';
import QuestionBankItem from '../../src/models/question-bank-item.model';
import InterviewBlueprint from '../../src/models/interview-blueprint.model';
import Role from '../../src/models/role.model';
import Level from '../../src/models/level.model';
import { AiSettingsModel } from '../../src/models/ai-settings.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { OperationRecordModel } from '../../src/models/operation-record.model';
import { OutboxEventModel } from '../../src/models/outbox-event.model';
import { InterviewSubmissionModel } from '../../src/models/interview-submission.model';
import { InterviewEvaluationResultModel } from '../../src/models/interview-evaluation-result.model';
import { UserQuotaLedgerModel } from '../../src/models/user-quota-ledger.model';
import { ProviderUsageAttemptModel } from '../../src/models/provider-usage-attempt.model';
import { ScriptedAiProvider } from '../helpers/ScriptedAiProvider';
import { FAREWELL, UNKNOWN_ANSWER, withFarewell } from '../../src/services/conversation/closing-responder';
import SkillNode from '../../src/models/skill-node.model';
import { MongoInterviewRepository } from '../../src/repositories/interview.repository';

class FakeEvents implements IEventPublisher {
  published: Array<{ event: string; payload: any }> = [];
  publish(event: string, payload: any): void {
    this.published.push({ event, payload });
  }
  subscribe(): void {}
  unsubscribe(): void {}
}

let replSet: MongoMemoryReplSet;
const models = [
  QuestionBankItem,
  InterviewBlueprint,
  Role,
  Level,
  AiSettingsModel,
  InterviewSessionModel,
  InterviewQuestionModel,
  OperationRecordModel,
  OutboxEventModel,
  InterviewSubmissionModel,
  InterviewEvaluationResultModel,
  UserQuotaLedgerModel,
  ProviderUsageAttemptModel,
] as const;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  await Promise.all(models.map((model) => (model as any).init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

beforeEach(async () => {
  await Promise.all(models.map((model) => (model as any).deleteMany({})));
});

const KEY_POINTS = [
  { id: 'kp-1', label: { en: 'Explains how a btree index speeds up lookups', vi: 'Giải thích index btree tăng tốc tra cứu' }, weight: 0.6, required: true, aliases: ['btree', 'index'] },
  { id: 'kp-2', label: { en: 'Mentions a concrete tradeoff', vi: 'Nêu đánh đổi cụ thể' }, weight: 0.4, required: false, aliases: ['tradeoff', 'danh doi'] },
];

const FOLLOW_UPS = [
  { whenCoverageBelow: 0.5, questionRef: null, text: { en: 'Bank follow-up A: how would you measure it?', vi: 'Câu nối tiếp A: bạn đo lường thế nào?' } },
  { whenCoverageBelow: 0.3, questionRef: null, text: { en: 'Bank follow-up B: what is a common mistake?', vi: 'Câu nối tiếp B: lỗi phổ biến là gì?' } },
];

async function seedBank(options: { withFollowUps: boolean; followUps?: unknown[] }) {
  const role = await Role.create({ code: 'BE_DEV', name: 'Backend Developer' });
  const level = await Level.create({ code: 'JUNIOR', name: 'Junior' });
  const roleId = role._id.toString();
  const levelId = level._id.toString();
  const base = {
    roleIds: [roleId],
    levelIds: [levelId],
    technologyIds: [],
    skillIds: [],
    estimatedSeconds: 120,
    modelAnswer: { en: 'answer', vi: 'trả lời' },
    source: 'CURATED',
    status: 'PUBLISHED',
  };
  for (const [index, difficulty] of [2, 2, 3, 3, 3, 4, 4, 5].entries()) {
    await QuestionBankItem.create({
      ...base,
      code: `BE-PRAC-${index}`,
      content: { en: `Practical question ${index} (d${difficulty})`, vi: `Câu thực hành ${index} (d${difficulty})` },
      difficulty,
      type: 'PRACTICAL',
      expectedKeyPoints: KEY_POINTS,
      followUps: options.withFollowUps ? (options.followUps ?? FOLLOW_UPS) : [],
    });
  }
  await QuestionBankItem.create({
    ...base,
    code: 'Q-DISCOVERY-01',
    content: { en: 'Tell me about a recent project and your role.', vi: 'Hãy kể về một dự án gần đây và vai trò của bạn.' },
    difficulty: 1,
    type: 'DISCOVERY',
    expectedKeyPoints: [
      { id: 'd-1', label: { en: 'Describes own role', vi: 'Mô tả vai trò bản thân' }, weight: 1, required: true,
        // H1: alias la cum nguoi tra loi tu noi; 'vai tro' / 'role' co san trong cau hoi nen khong duoc tinh.
        aliases: ['vai tro cua toi', 'my role', 'phu trach', 'i was responsible'] },
    ],
    followUps: options.withFollowUps ? FOLLOW_UPS : [],
  });
  return { roleId, levelId };
}

function buildServices(aiProvider = new ScriptedAiProvider()) {
  const selection = new QuestionSelectionService(
    new QuestionBankItemRepository(),
    new InterviewBlueprintRepository(),
    new CandidateProfileRepository(),
    new JobRequirementProfileRepository(),
    new FitAssessmentRepository(),
    new SkillNodeRepository(),
    new UserSkillProfileService(),
    new CvGroundedQuestionBuilder(),
    new AiAvailabilityService(),
    aiProvider
  );
  const conversation = new ConversationService(
    selection,
    new CvGroundedQuestionBuilder(),
    new DemonstratedSkillDetector(new SkillNormalizer(new SkillNodeRepository())),
    new AdaptivePlanner(),
    new AiAvailabilityService(),
    aiProvider
  );
  const events = new FakeEvents();
  const processor = new InterviewOperationProcessor(aiProvider, events, selection, {});
  const workflow = new InterviewWorkflowService({} as never);
  return { selection, conversation, processor, workflow, aiProvider };
}

async function startConversation(services: ReturnType<typeof buildServices>, ids: { roleId: string; levelId: string }) {
  const userId = new mongoose.Types.ObjectId().toString();
  const session = await InterviewSessionModel.create({
    userId,
    status: 'PENDING',
    version: 0,
    setupData: { jobPosition: ids.roleId, level: ids.levelId, techStacks: [], language: 'VI', strategy: 'ADAPTIVE' },
  });
  const receipt = await services.workflow.generateQuestions(session._id.toString(), userId, `gen-key-${session._id}`);
  await services.processor.process(receipt.operationId, 'GENERATE_QUESTIONS');
  return { userId, sessionId: session._id.toString() };
}

const STRONG =
  'Tôi đã dùng index btree trong dự án thanh toán, vai trò của tôi là thiết kế schema. Index btree giúp tra cứu theo khoá ' +
  'nhanh hơn vì cây cân bằng giảm số lần đọc đĩa; đánh đổi (tradeoff) là ghi chậm hơn và tốn bộ nhớ. Sau khi thêm index ' +
  'cho bảng giao dịch, thời gian truy vấn giảm từ 800ms xuống 40ms, chúng tôi đo bằng explain analyze trên 2 triệu bản ghi.';
const PARTIAL = 'Tôi nghĩ index giúp truy vấn nhanh hơn khi dữ liệu lớn, tôi đã dùng nó vài lần trong dự án.';
const DONT_KNOW = 'Em không biết ạ.';

async function current(sessionId: string) {
  const session = await InterviewSessionModel.findById(sessionId).lean();
  return session!;
}

describe('Phong van hoi thoai theo luot (ConversationService)', () => {
  it('generate chi tao cau mo dau (DISCOVERY trong kho, 0 token) va ke hoach 5 chu de', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const { sessionId } = await startConversation(services, ids);

    const session = await current(sessionId);
    expect(session.status).toBe('IN_PROGRESS');
    expect(session.conversation?.stage).toBe('MAIN');
    expect(session.conversation?.plan).toHaveLength(5);
    expect(session.metadata?.totalTokens ?? 0).toBe(0);

    const questions = await InterviewQuestionModel.find({ sessionId }).lean();
    expect(questions).toHaveLength(1);
    expect(questions[0].kind).toBe('MAIN');
    expect(questions[0].phase).toBe('OPENING');
    expect(questions[0].type).toBe('DISCOVERY');
    expect(questions[0].interviewerLead?.vi).toBeTruthy();
    expect(questions[0].followUps).toHaveLength(2);
    expect(session.conversation?.currentQuestionId).toBe(questions[0]._id.toString());
  });

  it('chay het phien: cau ky thuat tra loi lung chung -> AI probe truoc (F-06), cau ket, roi cham diem mot lan', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);

    // Luot 1: cau mo dau — tra loi day du -> chuyen chu de (khong hoi noi tiep).
    let session = await current(sessionId);
    let turn = await services.conversation.answerTurn(sessionId, userId, 'turn-key-0000001', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: STRONG,
    });
    expect(turn.action).toBe('NEXT');
    expect(turn.nextQuestion?.kind).toBe('MAIN');
    expect(turn.nextQuestion?.interviewerLead?.vi).toBeTruthy();

    // Luot 2: cau ky thuat tra loi lung chung -> F-06: AI probe duoc uu tien (con quota), du kho co cau noi tiep.
    // Loi dan noi dung su that: "hoi them ve diem ban vua neu" chi dung cho cau do AI viet tu cau tra loi.
    turn = await services.conversation.answerTurn(sessionId, userId, 'turn-key-0000002', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: PARTIAL,
    });
    expect(turn.action).toBe('FOLLOW_UP');
    expect(turn.nextQuestion?.kind).toBe('FOLLOW_UP');
    expect(turn.nextQuestion?.content.en).toContain('Scripted probe');
    expect(FOLLOW_UPS.map((f) => f.text.en)).not.toContain(turn.nextQuestion?.content.en);
    expect(services.aiProvider.probeCalls).toBe(1);
    expect(['Mình hỏi thêm về điểm bạn vừa nêu nhé.', 'Về phần bạn vừa kể, mình muốn hỏi sâu thêm một chút.']).toContain(
      turn.nextQuestion?.interviewerLead?.vi
    );

    // Tra loi tiep cho den cau ket.
    let guard = 0;
    while (turn.action !== 'CLOSING' && guard < 12) {
      guard += 1;
      turn = await services.conversation.answerTurn(sessionId, userId, `turn-key-loop-${guard}-xx`, turn.version, {
        questionId: turn.nextQuestion!.id,
        candidateAnswer: STRONG,
      });
    }
    expect(turn.action).toBe('CLOSING');
    expect(turn.nextQuestion?.kind).toBe('CLOSING');
    expect(turn.conversation?.mainAsked).toBe(5);

    // Cau ket -> FINISH -> EVALUATING.
    turn = await services.conversation.answerTurn(sessionId, userId, 'turn-key-closing-01', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: 'Team đang dùng quy trình review code như thế nào ạ?',
    });
    expect(turn.action).toBe('FINISH');
    expect(turn.status).toBe('EVALUATING');
    expect(turn.nextQuestion).toBeNull();
    // CLOSE-1: kich ban khong co AI tra loi cau ket -> cau mau "chua co thong tin" + chao ket.
    expect(turn.closingReply).toEqual(withFarewell(UNKNOWN_ANSWER));

    const questions = await InterviewQuestionModel.find({ sessionId }).sort({ order: 1 }).lean();
    const graded = questions.filter((q) => q.kind !== 'CLOSING');
    expect(graded.filter((q) => q.kind === 'MAIN')).toHaveLength(5);
    expect(graded.filter((q) => q.kind === 'FOLLOW_UP').length).toBeGreaterThanOrEqual(1);
    expect(graded.length).toBeLessThanOrEqual(8);
    // Moi cau kho chi hoi mot lan.
    const bankIds = questions.filter((q) => q.bankItemId).map((q) => String(q.bankItemId));
    expect(new Set(bankIds).size).toBe(bankIds.length);

    // Cham diem qua outbox: chi cham cau chinh + noi tiep.
    const evaluationOp = await OperationRecordModel.findOne({ targetId: sessionId, action: 'SUBMIT_ANSWERS' }).lean();
    expect(evaluationOp).toBeTruthy();
    await services.processor.process(evaluationOp!._id.toString(), 'SUBMIT_ANSWERS');
    session = await current(sessionId);
    expect(session.status).toBe('COMPLETED');
    expect(services.aiProvider.evaluateCalls).toBe(1);
    const scored = await InterviewQuestionModel.find({ sessionId }).lean();
    for (const q of scored) {
      if (q.kind === 'CLOSING') expect(q.score).toBeNull();
      else expect(typeof q.score).toBe('number');
    }
    expect(session.metadata?.totalTokens).toBeGreaterThan(0); // token cham diem + AI probe
  });

  // F-07 (03/12/2026): chu de mo dau khong tinh vao doi do kho; do kho chi doi sau chu de ky thuat dau tien.
  it('nang do kho sau cau tra loi tot, ha do kho sau "khong biet" (khong tinh cau mo dau)', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();

    // Tra loi lien tuc mot kieu cho toi khi chu de ky thuat dau tien ket thuc (co 1 diem do phu).
    const runUntilFirstTopic = async (answer: string, prefix: string) => {
      const started = await startConversation(services, ids);
      let session = await current(started.sessionId);
      let afterOpeningShift: number | null = null;
      for (let turn = 0; turn < 6 && session.conversation!.coverageHistory.length === 0; turn += 1) {
        const wasOpening = turn === 0;
        await services.conversation.answerTurn(started.sessionId, started.userId, `${prefix}-${turn}-key-000`, session.version, {
          questionId: session.conversation!.currentQuestionId!,
          candidateAnswer: answer,
        });
        session = await current(started.sessionId);
        if (wasOpening) afterOpeningShift = session.conversation!.difficultyShift;
      }
      return { afterOpeningShift, session };
    };

    const strong = await runUntilFirstTopic(STRONG, 'diff-strong');
    expect(strong.afterOpeningShift).toBe(0);
    expect(strong.session.conversation!.coverageHistory).toHaveLength(1);
    expect(strong.session.conversation!.difficultyShift).toBe(1);

    const weak = await runUntilFirstTopic(DONT_KNOW, 'diff-weak');
    expect(weak.afterOpeningShift).toBe(0);
    expect(weak.session.conversation!.difficultyShift).toBe(-1);
  });

  it('kho khong co cau noi tiep -> AI probe (co gioi han); AI loi -> cau mau', async () => {
    const ids = await seedBank({ withFollowUps: false });
    const services = buildServices(new ScriptedAiProvider([], [], [new Error('provider down')]));
    const { userId, sessionId } = await startConversation(services, ids);
    let session = await current(sessionId);
    const warn = vi.spyOn(logger, 'warn');
    // Cau mo dau: tra loi lung chung -> AI probe nhung provider loi -> cau mau, 0 token.
    const turn = await services.conversation.answerTurn(sessionId, userId, 'probe-key-0000001', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      // Co noi dung nhung khong neu ro y chinh (vai tro ban than) -> vung xam.
      candidateAnswer:
        'Gần đây tôi tham gia một hệ thống quản lý kho cho công ty bán lẻ, gồm nhiều dịch vụ nhỏ giao tiếp qua hàng đợi. ' +
        'Hệ thống xử lý đơn hàng, đồng bộ tồn kho giữa các chi nhánh và gửi thông báo cho khách hàng khi đơn thay đổi trạng thái, ' +
        'chạy trên nền tảng đám mây.',
    });
    expect(turn.action).toBe('FOLLOW_UP');
    expect(services.aiProvider.probeCalls).toBe(1);
    // PROBE-1: loi probe duoc ghi log bang MA ly do, khong co noi dung cau tra loi.
    const probeLog = warn.mock.calls.find((c) => c[0] === 'ai.probe_failed');
    expect(probeLog?.[1]).toMatchObject({ resourceType: 'interview', resourceId: sessionId, reasonCode: expect.any(String) });
    expect(JSON.stringify(probeLog)).not.toContain('kho cho công ty');
    warn.mockRestore();
    session = await current(sessionId);
    expect(session.conversation!.aiProbesUsed).toBe(1);
    expect(session.metadata?.totalTokens ?? 0).toBe(0);

    // Cau chinh tiep theo tra loi lung chung -> AI probe thanh cong, cong token.
    let next = await services.conversation.answerTurn(sessionId, userId, 'probe-key-0000002', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: STRONG,
    });
    expect(next.action).toBe('NEXT');
    next = await services.conversation.answerTurn(sessionId, userId, 'probe-key-0000003', next.version, {
      questionId: next.nextQuestion!.id,
      candidateAnswer: PARTIAL,
    });
    expect(next.action).toBe('FOLLOW_UP');
    expect(next.nextQuestion?.content.en).toContain('Scripted probe');
    session = await current(sessionId);
    expect(session.conversation!.aiProbesUsed).toBe(2);
    expect(session.metadata?.totalTokens).toBe(40);
  });

  // F-06 (30/11/2026): cau noi tiep da gan y chinh. GAP nham kp-2 (danh doi), DEEPEN cho nguoi tra loi tot.
  it('F-06: AI probe loi -> cau kho nham dung y con thieu; tra loi STRONG -> cau dao sau; loi dan dung nguon', async () => {
    const TAGGED = [
      { whenCoverageBelow: 0.5, questionRef: null, purpose: 'GAP', targetKeyPointId: 'kp-2', text: { en: 'Gap follow-up: what does an index cost you?', vi: 'Câu nối tiếp thiếu ý: index phải đánh đổi gì?' } },
      { whenCoverageBelow: 0.3, questionRef: null, purpose: 'DEEPEN', targetKeyPointId: null, text: { en: 'Deepen follow-up: when would the planner ignore your index?', vi: 'Câu đào sâu: khi nào planner bỏ qua index của bạn?' } },
    ];
    const ids = await seedBank({ withFollowUps: true, followUps: TAGGED });
    const services = buildServices(new ScriptedAiProvider([], [], [new Error('provider down')]));
    const { userId, sessionId } = await startConversation(services, ids);
    let session = await current(sessionId);
    let turn = await services.conversation.answerTurn(sessionId, userId, 'f06-key-00000001', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: STRONG,
    });
    expect(turn.action).toBe('NEXT');

    // Cau ky thuat, tra loi thieu y "danh doi" (kp-2): AI duoc thu truoc nhung loi -> cau kho nham kp-2, khong phai cau mau.
    turn = await services.conversation.answerTurn(sessionId, userId, 'f06-key-00000002', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: PARTIAL,
    });
    expect(turn.action).toBe('FOLLOW_UP');
    expect(services.aiProvider.probeCalls).toBe(1);
    expect(turn.nextQuestion?.content.en).toBe(TAGGED[0].text.en);
    expect(['Vẫn ở chủ đề này, mình hỏi thêm một khía cạnh khác nhé.', 'Cũng trong chủ đề này, mình hỏi thêm một câu nhé.']).toContain(
      turn.nextQuestion?.interviewerLead?.vi
    );
    const gapQuestion = await InterviewQuestionModel.findById(turn.nextQuestion!.id).lean();
    expect((gapQuestion!.expectedKeyPoints ?? []).map((kp: any) => kp.id)).toEqual(['kp-2-fu']);

    // Tra loi cau noi tiep -> sang cau chinh moi; tra loi STRONG -> hoi dao sau bang cau DEEPEN.
    turn = await services.conversation.answerTurn(sessionId, userId, 'f06-key-00000003', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: STRONG,
    });
    expect(turn.action).toBe('NEXT');
    turn = await services.conversation.answerTurn(sessionId, userId, 'f06-key-00000004', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: STRONG,
    });
    expect(turn.action).toBe('FOLLOW_UP');
    expect(turn.nextQuestion?.content.en).toBe(TAGGED[1].text.en);
    expect(['Mình đi sâu thêm một bước ở chủ đề này nhé.', 'Mình thử một câu khó hơn trong cùng chủ đề nhé.']).toContain(turn.nextQuestion?.interviewerLead?.vi);
    expect(services.aiProvider.probeCalls).toBe(1); // dao sau dung cau kho, khong goi AI
    const deepQuestion = await InterviewQuestionModel.findById(turn.nextQuestion!.id).lean();
    expect(deepQuestion!.expectedKeyPoints ?? []).toHaveLength(0);
  });

  it('gui lap cung Idempotency-Key tra lai ket qua cu; sai luot/version -> 409', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);
    const session = await current(sessionId);
    const questionId = session.conversation!.currentQuestionId!;
    const first = await services.conversation.answerTurn(sessionId, userId, 'replay-key-000001', session.version, {
      questionId,
      candidateAnswer: STRONG,
    });
    const again = await services.conversation.answerTurn(sessionId, userId, 'replay-key-000001', session.version, {
      questionId,
      candidateAnswer: STRONG,
    });
    expect(again.replayed).toBe(true);
    expect(again.nextQuestion?.id).toBe(first.nextQuestion?.id);
    expect(await InterviewQuestionModel.countDocuments({ sessionId })).toBe(2);

    await expect(
      services.conversation.answerTurn(sessionId, userId, 'replay-key-000002', session.version, {
        questionId,
        candidateAnswer: STRONG,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      services.conversation.answerTurn(sessionId, userId, 'replay-key-000001', session.version, {
        questionId,
        candidateAnswer: 'khac',
      })
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
  });

  it('phien bai thi cu (STANDARD) van sinh 5 cau va khong co conversation', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const userId = new mongoose.Types.ObjectId().toString();
    const session = await InterviewSessionModel.create({
      userId,
      status: 'PENDING',
      version: 0,
      setupData: { jobPosition: ids.roleId, level: ids.levelId, techStacks: [], language: 'VI', strategy: 'STANDARD' },
    });
    const receipt = await services.workflow.generateQuestions(session._id.toString(), userId, `gen-key-std-${session._id}`);
    await services.processor.process(receipt.operationId, 'GENERATE_QUESTIONS');
    const stored = await current(session._id.toString());
    expect(stored.conversation ?? null).toBeNull();
    expect(await InterviewQuestionModel.countDocuments({ sessionId: session._id })).toBe(5);
  });
});

describe('F-03 tin hieu ky nang CONFIRMED / INFLATED / HIDDEN', () => {
  it('tra loi tot -> CONFIRMED (+ HIDDEN neu CV khong ghi); chi nhac ten trong cau yeu -> INFLATED; trang ket qua doi chieu CV', async () => {
    await SkillNode.init();
    await SkillNode.deleteMany({});
    const [indexing, redis, schema] = await SkillNode.create([
      { code: 'DB_INDEXING', name: { en: 'Database indexing', vi: 'Đánh index CSDL' }, kind: 'CONCEPT', aliases: ['index btree'] },
      { code: 'REDIS', name: { en: 'Redis', vi: 'Redis' }, kind: 'DATABASE', aliases: ['redis'] },
      { code: 'SCHEMA_DESIGN', name: { en: 'Schema design', vi: 'Thiết kế schema' }, kind: 'CONCEPT', aliases: ['thiet ke schema'] },
    ]);
    const ids = await seedBank({ withFollowUps: false });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);
    // Gia lap phien JD+CV: CV co DB_INDEXING va REDIS (khong co SCHEMA_DESIGN).
    await InterviewSessionModel.updateOne(
      { _id: sessionId },
      { $set: { 'conversation.cvSkillIds': [String(indexing._id), String(redis._id)] } }
    );
    let session = await current(sessionId);
    const firstId = session.conversation!.currentQuestionId!;
    await InterviewQuestionModel.updateOne({ _id: firstId }, { $set: { skillIds: [String(indexing._id)] } });

    // Luot 1: tra loi tot, co ke "thiet ke schema" (CV khong ghi) trong cau co mo ta cach dung.
    let turn = await services.conversation.answerTurn(sessionId, userId, 'f03-key-turn-0001', session.version, {
      questionId: firstId,
      candidateAnswer: STRONG,
    });
    // Luot 2: cau ve REDIS, chi nhac ten + "thanh thao" (kieu persona P4).
    const secondId = turn.nextQuestion!.id;
    await InterviewQuestionModel.updateOne({ _id: secondId }, { $set: { skillIds: [String(redis._id)] } });
    turn = await services.conversation.answerTurn(sessionId, userId, 'f03-key-turn-0002', turn.version, {
      questionId: secondId,
      candidateAnswer: 'Em dùng Redis rất nhiều, em thành thạo Redis ạ.',
    });

    session = await current(sessionId);
    const byId = new Map(session.conversation!.skillSignals.map((s) => [s.skillId, s]));
    expect(byId.get(String(indexing._id))).toMatchObject({ disposition: 'CONFIRMED', onCv: true });
    expect(byId.get(String(schema._id))).toMatchObject({ disposition: 'HIDDEN', onCv: false });
    expect(byId.get(String(redis._id))).toMatchObject({ disposition: 'INFLATED', onCv: true });

    // Trang ket qua: chi khi COMPLETED.
    const repo = new MongoInterviewRepository().forOwner(userId);
    expect((await repo.findById(sessionId))?.skillEvidence).toBeUndefined();
    await InterviewSessionModel.updateOne({ _id: sessionId }, { $set: { status: 'COMPLETED' } });
    const entity = await repo.findById(sessionId);
    expect(entity?.skillEvidence).toEqual({
      notShown: [{ skillId: String(redis._id), name: { en: 'Redis', vi: 'Redis' } }],
      hidden: [{ skillId: String(schema._id), name: { en: 'Schema design', vi: 'Thiết kế schema' } }],
    });
  });

  it('phien khong co CV (MANUAL): khong co HIDDEN, trang ket qua khong co khoi doi chieu CV', async () => {
    const ids = await seedBank({ withFollowUps: false });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);
    let session = await current(sessionId);
    expect(session.conversation?.cvSkillIds ?? null).toBeNull();
    await services.conversation.answerTurn(sessionId, userId, 'f03-key-manual-01', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: STRONG,
    });
    session = await current(sessionId);
    expect(session.conversation!.skillSignals.some((s) => s.disposition === 'HIDDEN')).toBe(false);
    await InterviewSessionModel.updateOne({ _id: sessionId }, { $set: { status: 'COMPLETED' } });
    expect((await new MongoInterviewRepository().forOwner(userId).findById(sessionId))?.skillEvidence).toBeNull();
  });
});

describe('P4-21 inputMode cua luot tra loi', () => {
  it('luu cach nhap (VOICE/MIXED) vao cau hoi, mac dinh TEXT, khong anh huong cham diem', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);

    let session = await current(sessionId);
    const firstId = session.conversation!.currentQuestionId!;
    const turn = await services.conversation.answerTurn(sessionId, userId, 'turn-key-voice-01', session.version, {
      questionId: firstId,
      candidateAnswer: STRONG,
      inputMode: 'VOICE',
    });
    expect(turn.action).toBe('NEXT');
    const first = await InterviewQuestionModel.findById(firstId).lean();
    expect(first?.answerInputMode).toBe('VOICE');

    await services.conversation.answerTurn(sessionId, userId, 'turn-key-voice-02', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: STRONG,
    });
    const second = await InterviewQuestionModel.findById(turn.nextQuestion!.id).lean();
    expect(second?.answerInputMode).toBe('TEXT');
    session = await current(sessionId);
    expect(session.status).toBe('IN_PROGRESS');
  });
});

describe('CLARIFY-1 ung vien hoi lai ve cau hoi', () => {
  it('hoi lai -> nguoi phong van lam ro, cau hien tai giu nguyen, khong tinh la tra loi; sau do tra loi binh thuong', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);
    let session = await current(sessionId);
    const questionId = session.conversation!.currentQuestionId!;

    const clarify = await services.conversation.answerTurn(sessionId, userId, 'clarify-key-00001', session.version, {
      questionId,
      candidateAnswer: 'Ý anh là dự án ở trường hay dự án đi làm ạ?',
    });
    expect(clarify.action).toBe('CLARIFY');
    expect(clarify.version).toBe(session.version + 1);
    expect(clarify.nextQuestion?.id).toBe(questionId);
    expect(clarify.clarification).toMatchObject({ outcome: 'CLARIFIED', trigger: 'AUTO' });
    expect(clarify.nextQuestion?.clarifications).toHaveLength(1);
    expect(clarify.conversation).toMatchObject({ clarificationsUsed: 1, currentQuestionId: questionId });
    expect(services.aiProvider.clarifyCalls).toBe(1);
    // AI khong nhan y chinh / alias cua cau hoi.
    expect(services.aiProvider.lastClarifyContent).not.toContain('vai tro cua toi');

    const question = await InterviewQuestionModel.findById(questionId).lean();
    expect(question!.answeredAt).toBeNull();
    expect(question!.candidateAnswer ?? null).toBeNull();
    expect(question!.clarifications).toHaveLength(1);
    session = await current(sessionId);
    expect(session.conversation!.clarificationsUsed).toBe(1);
    expect(session.metadata?.totalTokens).toBe(40);
    expect(await InterviewQuestionModel.countDocuments({ sessionId })).toBe(1);

    // Gui lap cung khoa -> tra lai luot hoi lai, khong ghi them.
    const again = await services.conversation.answerTurn(sessionId, userId, 'clarify-key-00001', clarify.version - 1, {
      questionId,
      candidateAnswer: 'Ý anh là dự án ở trường hay dự án đi làm ạ?',
    });
    expect(again).toMatchObject({ replayed: true, action: 'CLARIFY' });
    expect((await InterviewQuestionModel.findById(questionId).lean())!.clarifications).toHaveLength(1);

    // Version cu sau khi hoi lai -> 409 (tab khac / gui cau tra loi voi version cu).
    await expect(
      services.conversation.answerTurn(sessionId, userId, 'clarify-key-00002', clarify.version - 1, { questionId, candidateAnswer: STRONG })
    ).rejects.toMatchObject({ statusCode: 409 });

    const answered = await services.conversation.answerTurn(sessionId, userId, 'clarify-key-00003', clarify.version, {
      questionId,
      candidateAnswer: STRONG,
    });
    expect(answered.action).toBe('NEXT');
    expect(answered.conversation?.clarificationsUsed).toBe(1);
    const saved = await InterviewQuestionModel.findById(questionId).lean();
    expect(saved!.candidateAnswer).toBe(STRONG);
  });

  it('xin dap an -> tu choi bang cau mau, 0 token, khong goi AI; bam "Hoi lai" voi noi dung la cau tra loi van khong bi tinh', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices();
    const { userId, sessionId } = await startConversation(services, ids);
    const session = await current(sessionId);
    const questionId = session.conversation!.currentQuestionId!;

    const declined = await services.conversation.answerTurn(sessionId, userId, 'clarify-key-00011', session.version, {
      questionId,
      candidateAnswer: 'Anh cho em xin đáp án mẫu được không?',
    });
    expect(declined.clarification).toMatchObject({ outcome: 'DECLINED' });
    expect(services.aiProvider.clarifyCalls).toBe(0);
    expect((await current(sessionId)).metadata?.totalTokens ?? 0).toBe(0);

    // intent ANSWER: "gui lai nhu cau tra loi" -> la cau tra loi du co dau hoi.
    const asAnswer = await services.conversation.answerTurn(sessionId, userId, 'clarify-key-00012', declined.version, {
      questionId,
      candidateAnswer: 'Ý anh là dự án ở trường ạ?',
      intent: 'ANSWER',
    });
    expect(asAnswer.action).not.toBe('CLARIFY');
    expect((await InterviewQuestionModel.findById(questionId).lean())!.answeredAt).not.toBeNull();
  });

  it('AI bao tin nhan thuc ra la cau tra loi -> lượt di tiep nhu cau tra loi, token AI van cong', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices(
      new ScriptedAiProvider([], [], [], [{ data: { type: 'ANSWER' }, audit: { promptTokenCount: 5, candidatesTokenCount: 5, totalTokenCount: 10 } }])
    );
    const { userId, sessionId } = await startConversation(services, ids);
    const session = await current(sessionId);
    const turn = await services.conversation.answerTurn(sessionId, userId, 'clarify-key-00021', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: 'Em làm backend cho dự án thương mại điện tử, được không ạ?',
    });
    expect(turn.action).not.toBe('CLARIFY');
    expect(services.aiProvider.clarifyCalls).toBe(1);
    expect((await current(sessionId)).metadata?.totalTokens ?? 0).toBeGreaterThanOrEqual(10);
  });
});

describe('PROBE-1: ma ly do AI probe that bai', () => {
  it('qua gio -> AI_TIMEOUT; loi dich vu -> AI_DEPENDENCY_UNAVAILABLE; con lai -> ma da phan loai', () => {
    expect(probeFailureReason(new Error('AI_PROBE_TIMEOUT'))).toBe('AI_TIMEOUT');
    expect(probeFailureReason(new AppError('x', 503, 'AI_PROVIDER_UNAVAILABLE'))).toBe('AI_DEPENDENCY_UNAVAILABLE');
    expect(probeFailureReason(new SyntaxError('bad json'))).toBe('AI_OUTPUT_INVALID');
  });
});

describe('REDIRECT-1 keo ung vien ve cau hoi khi tra loi lac de', () => {
  // Cau tra loi dai, khong nhac index / btree / tradeoff: noi ve Kafka (lac de so voi cau hoi index).
  const OFF_TOPIC =
    'Ở dự án trước em dùng Kafka, chia topic theo mã ví để giữ thứ tự giao dịch của cùng một ví trong một partition. ' +
    'Consumer xử lý xong mới commit offset và mỗi message có khóa riêng nên khi xử lý lại cũng không ghi trùng dữ liệu.';

  it('AI xac nhan lac de -> nguoi phong van nhac lai cau hoi, cau giu nguyen, khong tinh luot hoi lai; lan 2 thi coi la cau tra loi', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices(
      new ScriptedAiProvider([], [], [], [], [{ data: { verdict: 'OFF_TOPIC' }, audit: { promptTokenCount: 10, candidatesTokenCount: 3, totalTokenCount: 13 } }])
    );
    const { userId, sessionId } = await startConversation(services, ids);
    let session = await current(sessionId);
    // Cau mo dau khong xet lac de.
    let turn = await services.conversation.answerTurn(sessionId, userId, 'redirect-key-0001', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: STRONG,
    });
    expect(turn.action).toBe('NEXT');
    expect(services.aiProvider.relevanceCalls).toBe(0);
    const questionId = turn.nextQuestion!.id;

    const redirected = await services.conversation.answerTurn(sessionId, userId, 'redirect-key-0002', turn.version, {
      questionId,
      candidateAnswer: OFF_TOPIC,
    });
    expect(redirected.action).toBe('CLARIFY');
    expect(redirected.nextQuestion?.id).toBe(questionId);
    expect(redirected.clarification).toMatchObject({ outcome: 'REDIRECTED', trigger: 'AUTO', ask: OFF_TOPIC });
    expect(redirected.clarification?.reply.vi).toContain('Câu mình hỏi là');
    expect(redirected.conversation).toMatchObject({ clarificationsUsed: 0 });
    expect(services.aiProvider.relevanceCalls).toBe(1);
    const question = await InterviewQuestionModel.findById(questionId).lean();
    expect(question!.answeredAt).toBeNull();
    expect(question!.clarifications).toHaveLength(1);
    session = await current(sessionId);
    expect(session.metadata?.totalTokens).toBe(13);

    // Lan 2 cung noi dung: khong keo lai nua, khong goi AI kiem tra -> luot binh thuong.
    turn = await services.conversation.answerTurn(sessionId, userId, 'redirect-key-0003', redirected.version, {
      questionId,
      candidateAnswer: OFF_TOPIC,
    });
    expect(turn.action).not.toBe('CLARIFY');
    expect(services.aiProvider.relevanceCalls).toBe(1);
    expect((await InterviewQuestionModel.findById(questionId).lean())!.candidateAnswer).toBe(OFF_TOPIC);
  });

  it('AI noi dung chu de / AI loi / ung vien bam gui nhu cau tra loi -> khong keo lai', async () => {
    for (const [index, outcome] of [{ data: { verdict: 'PARTIAL' }, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } }, new Error('provider down')].entries()) {
      await Promise.all(models.map((model) => (model as any).deleteMany({})));
      const ids = await seedBank({ withFollowUps: true });
      const services = buildServices(new ScriptedAiProvider([], [], [], [], [outcome as never]));
      const { userId, sessionId } = await startConversation(services, ids);
      const session = await current(sessionId);
      const first = await services.conversation.answerTurn(sessionId, userId, `redirect-b-${index}-01`, session.version, {
        questionId: session.conversation!.currentQuestionId!,
        candidateAnswer: STRONG,
      });
      const turn = await services.conversation.answerTurn(sessionId, userId, `redirect-b-${index}-02`, first.version, {
        questionId: first.nextQuestion!.id,
        candidateAnswer: OFF_TOPIC,
      });
      expect(turn.action).not.toBe('CLARIFY');
      expect(services.aiProvider.relevanceCalls).toBe(1);
    }
    await Promise.all(models.map((model) => (model as any).deleteMany({})));
    const ids = await seedBank({ withFollowUps: true });
    const services = buildServices(new ScriptedAiProvider([], [], [], [], [{ data: { verdict: 'OFF_TOPIC' }, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } }]));
    const { userId, sessionId } = await startConversation(services, ids);
    const session = await current(sessionId);
    const first = await services.conversation.answerTurn(sessionId, userId, 'redirect-c-0001', session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: STRONG,
    });
    const turn = await services.conversation.answerTurn(sessionId, userId, 'redirect-c-0002', first.version, {
      questionId: first.nextQuestion!.id,
      candidateAnswer: OFF_TOPIC,
      intent: 'ANSWER',
    });
    expect(turn.action).not.toBe('CLARIFY');
    expect(services.aiProvider.relevanceCalls).toBe(0);
  });
});


describe('CLOSE-1 nguoi phong van tra loi cau hoi cua ung vien o cau ket roi chao ket', () => {
  const closingUsage = { promptTokenCount: 30, candidatesTokenCount: 40, totalTokenCount: 70 };

  // Tra loi tot cho den cau ket; tra ve luot CLOSING.
  async function toClosing(services: ReturnType<typeof buildServices>, ids: Awaited<ReturnType<typeof seedBank>>, prefix: string) {
    const { userId, sessionId } = await startConversation(services, ids);
    const session = await current(sessionId);
    let turn = await services.conversation.answerTurn(sessionId, userId, `${prefix}-0000`, session.version, {
      questionId: session.conversation!.currentQuestionId!,
      candidateAnswer: STRONG,
    });
    let guard = 0;
    while (turn.action !== 'CLOSING' && guard < 12) {
      guard += 1;
      turn = await services.conversation.answerTurn(sessionId, userId, `${prefix}-loop-${guard}`, turn.version, {
        questionId: turn.nextQuestion!.id,
        candidateAnswer: STRONG,
      });
    }
    expect(turn.action).toBe('CLOSING');
    return { userId, sessionId, turn };
  }

  it('ung vien hoi -> AI tra loi tu JD + chao ket, luu vao cau ket, cong token, khong cham cau ket', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const reply = { vi: 'Mô tả công việc chưa nói về quy trình review code, bạn nên hỏi nhà tuyển dụng nhé.', en: 'The job description does not cover code review, worth asking the recruiter.' };
    const services = buildServices(new ScriptedAiProvider([], [], [], [], [], [{ data: { hasQuestion: true, reply }, audit: closingUsage }]));
    const { userId, sessionId, turn } = await toClosing(services, ids, 'close-a');
    const before = (await current(sessionId)).metadata?.totalTokens ?? 0;
    const done = await services.conversation.answerTurn(sessionId, userId, 'close-a-final', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: 'Team đang review code như thế nào ạ?',
    });
    expect(done.action).toBe('FINISH');
    expect(done.status).toBe('EVALUATING');
    expect(done.closingReply).toEqual(withFarewell(reply));
    expect(services.aiProvider.closingCalls).toBe(1);
    expect(services.aiProvider.lastClosingContent).toContain('Team đang review code');
    // Phien thu cong: AI nhan TEN vi tri / cap do (setupData luu id), khong nhan id.
    expect(services.aiProvider.lastClosingContent).toContain('Backend Developer');
    expect(services.aiProvider.lastClosingContent).toContain('Junior');
    expect(services.aiProvider.lastClosingContent).not.toContain(String(ids.roleId));
    const closing = await InterviewQuestionModel.findById(turn.nextQuestion!.id).lean();
    expect(closing!.interviewerReply).toMatchObject({ source: 'AI', vi: withFarewell(reply).vi });
    expect(closing!.candidateAnswer).toBe('Team đang review code như thế nào ạ?');
    expect((await current(sessionId)).metadata?.totalTokens).toBe(before + closingUsage.totalTokenCount);
    // Xem lai phien: cau ket co loi cuoi cua nguoi phong van.
    const view = await new MongoInterviewRepository().forOwner(userId).findById(sessionId);
    expect(view?.questions?.find((q) => q.kind === 'CLOSING')?.interviewerReply).toEqual(withFarewell(reply));
  });

  it('bam "Khong co cau hoi" / tra loi "khong a" -> chi chao ket, khong goi AI', async () => {
    for (const [index, input] of [{ skipped: true }, { candidateAnswer: 'Dạ em không có câu hỏi ạ, cảm ơn anh' }].entries()) {
      await Promise.all(models.map((model) => (model as any).deleteMany({})));
      const ids = await seedBank({ withFollowUps: true });
      const services = buildServices(new ScriptedAiProvider());
      const { userId, sessionId, turn } = await toClosing(services, ids, `close-b${index}`);
      const done = await services.conversation.answerTurn(sessionId, userId, `close-b${index}-final`, turn.version, {
        questionId: turn.nextQuestion!.id,
        ...input,
      });
      expect(done.action).toBe('FINISH');
      expect(done.closingReply).toEqual(FAREWELL);
      expect(services.aiProvider.closingCalls).toBe(0);
      expect((await InterviewQuestionModel.findById(turn.nextQuestion!.id).lean())!.interviewerReply).toMatchObject({ source: 'TEMPLATE' });
    }
  });

  it('AI bia con so -> cau mau, ghi log ma UNGROUNDED_REPLY (khong ghi noi dung)', async () => {
    const ids = await seedBank({ withFollowUps: true });
    const warn = vi.spyOn(logger, 'warn');
    const services = buildServices(
      new ScriptedAiProvider([], [], [], [], [], [
        { data: { hasQuestion: true, reply: { vi: 'Lương khoảng 25 triệu một tháng.', en: 'Around 25 million a month.' } }, audit: closingUsage },
      ])
    );
    const { userId, sessionId, turn } = await toClosing(services, ids, 'close-c');
    const done = await services.conversation.answerTurn(sessionId, userId, 'close-c-final', turn.version, {
      questionId: turn.nextQuestion!.id,
      candidateAnswer: 'Mức lương cho vị trí này là bao nhiêu ạ?',
    });
    expect(done.closingReply).toEqual(withFarewell(UNKNOWN_ANSWER));
    const call = warn.mock.calls.find(([event]) => event === 'ai.closing_reply_failed');
    expect(call?.[1]).toMatchObject({ reasonCode: 'UNGROUNDED_REPLY', promptVersion: 'ICLOSING-v1' });
    // Kiem chu dac trung cua noi dung bia, khong kiem so "25": resourceId (ObjectId ngau nhien) co the chua "25".
    const logged = JSON.stringify(call?.[1]);
    expect(logged).not.toContain('triệu');
    expect(logged).not.toContain('million');
    warn.mockRestore();
  });
});
