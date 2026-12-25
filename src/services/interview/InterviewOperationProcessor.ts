// Tác dụng: Worker xử lý OperationRecord: GENERATE_QUESTIONS → QuestionSelectionService (ngân hàng câu
//   hỏi; AI chỉ là fallback; ADAPTIVE chỉ chuẩn bị kế hoạch + câu đầu); SUBMIT_ANSWERS → chấm điểm bằng
//   AI; lease/retry/backoff; publish `STATE_CHANGED`.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: GenerateQuestionJobHandler / EvaluateAnswersJobHandler (job Agenda do OutboxDispatcher đẩy).
 * process(operationId, action):
 *   1. Nhận khoá thao tác (PENDING, hoặc PROCESSING đã hết hạn khoá) → tăng attempts.
 *   2. GENERATE_QUESTIONS → QuestionSelectionService.selectForSession (ADAPTIVE: chỉ kế hoạch + câu đầu).
 *      SUBMIT_ANSWERS → lấy bản nộp → bộ đệm kết quả chấm (evaluation-cache.ts, SCORE-1: trúng thì 0 token) hoặc
 *      evaluateThroughBoundary (AI chấm cả buổi 1 lần) → validateEvaluationResult → ghi bộ đệm, log đếm cờ kiểm chéo.
 *   3. commitGeneratedQuestions / commitEvaluation trong transaction: lưu kết quả, đổi trạng thái phiên, chốt quota.
 *   4. Phát STATE_CHANGED (InterviewEventBus) → SSE báo trình duyệt.
 *   Lỗi → handleProviderFailure: lỗi tạm thời và còn lượt → PENDING + chờ lùi dần; không thì FAILED + trả lại quota.
 *   Chấm điểm FAILED (failedStage EVALUATION, C1): lưu kèm điểm sơ bộ 0 token (provisional-evaluation.ts), giữ bản nộp;
 *   người dùng chấm lại qua InterviewWorkflowService.retryEvaluation → lệnh SUBMIT_ANSWERS mới chạy lại đúng hàm này.
 * → Đọc tiếp: services/selection/QuestionSelectionService.ts, services/ai/prompt-security.ts. Mục 3.7 và 3.10.
 */
import { randomUUID } from 'node:crypto';
import mongoose, { ClientSession } from 'mongoose';
import { inject, singleton } from 'tsyringe';
import { IEventPublisher } from '../../domain/events/IEventPublisher';
import { IAiProvider, AiUsageMetadata } from '../../domain/interview/types';
import { InterviewEvaluationResultModel } from '../../models/interview-evaluation-result.model';
import { InterviewQuestionModel, type IInterviewQuestionFollowUp } from '../../models/interview-question.model';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewSubmissionModel } from '../../models/interview-submission.model';
import { OperationAction, OperationRecordModel } from '../../models/operation-record.model';
import { OutboxEventModel } from '../../models/outbox-event.model';
import { ProviderUsageAttemptModel } from '../../models/provider-usage-attempt.model';
import { UserQuotaLedgerModel } from '../../models/user-quota-ledger.model';
import { InterviewQuotaModel } from '../../models/interview-quota.model';
import { interviewGenerateQuotaKey } from '../quota/InterviewQuotaService';
import { GRADED_TURNS_MAX, QUESTION_COUNT } from '../../domain/interview/constants';
import { classifyProviderError } from '../ai/provider-errors';
import { RETRY_LIMITS } from '../ai/provider-retry';

// T3 (03/12/2026): khoa thao tac phai dai hon thoi gian toi da cua MOT lan goi AI (moi lan thu + nghi giua cac lan),
// cong 30s cho doc/ghi DB. Truoc day 60s < 90s cua providerRetry: lan goi cham dai thi khoa het han, Outbox phat lai,
// worker khac goi AI them mot lan nua (ton token) va ket qua cua worker dau bi bo vi mat leaseToken.
export const DEFAULT_OPERATION_LEASE_MS = RETRY_LIMITS.totalMs + 30_000;
import { logger } from '../../infrastructure/logging/logger';
import { buildProvisionalEvaluation } from './provisional-evaluation';
import { summarizeScoreChecks } from './score-cross-check';
import { evaluationCacheKey, readEvaluationCache, writeEvaluationCache } from './evaluation-cache';
import { GradedQuestionDoc, loadLearningPath } from './learning-path';
import { getEnv } from '../../config/env';
import { PROMPT_VERSION } from '../ai/prompt-security';
import { INTERVIEW_PERSONALIZE_PROMPT_VERSION } from '../ai/interview-personalize-prompt';
import { EvaluationResult, ProvisionalEvaluation } from '../../domain/interview/types';
import { validateEvaluationResult } from '../ai/output-validation';
import { EvaluationContext, EvaluationQuestion, evaluateThroughBoundary } from '../ai/prompt-security';
import FitAssessment from '../../models/fit-assessment.model';
import JobRequirementProfile from '../../models/job-requirement-profile.model';
import { QuestionSelectionService } from '../selection/QuestionSelectionService';
import { SelectionResult } from '../selection/types';
import { ConversationState } from '../../domain/interview/conversation';
import { buildInitialConversation, toQuestionDoc } from '../conversation/conversation-builder';
import { greetingLead } from '../conversation/interviewer-lines';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface OperationProcessorHooks {
  afterProviderBeforeCommit?: (operationId: string) => void | Promise<void>;
  afterCommitBeforeAck?: (operationId: string) => void | Promise<void>;
}

export interface OperationProcessorOptions {
  now?: () => Date;
  random?: () => number;
  leaseMs?: number;
  maxAttempts?: number;
  baseRetryMs?: number;
  maxRetryMs?: number;
  hooks?: OperationProcessorHooks;
}

const withTransaction = async <T>(work: (session: ClientSession) => Promise<T>): Promise<T | undefined> => {
  const session = await mongoose.startSession();
  let result: T | undefined;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
  } finally {
    await session.endSession();
  }
  return result;
};

const usageFields = (usage: AiUsageMetadata) => ({
  promptTokens: usage.promptTokenCount,
  candidatesTokens: usage.candidatesTokenCount,
  totalTokens: usage.totalTokenCount
});

@singleton()
export class InterviewOperationProcessor {
  private readonly now: () => Date;
  private readonly random: () => number;
  private readonly leaseMs: number;
  private readonly maxAttempts: number;
  private readonly baseRetryMs: number;
  private readonly maxRetryMs: number;
  private readonly hooks: OperationProcessorHooks;

  constructor(
    @inject('IAiProvider') private readonly aiProvider: IAiProvider,
    @inject('IEventPublisher') private readonly eventPublisher: IEventPublisher,
    @inject(QuestionSelectionService) private readonly questionSelectionService: QuestionSelectionService,
    @inject('OperationProcessorOptions') options: OperationProcessorOptions = {}
  ) {
    this.now = options.now ?? (() => new Date());
    this.random = options.random ?? Math.random;
    this.leaseMs = options.leaseMs ?? DEFAULT_OPERATION_LEASE_MS;
    this.maxAttempts = options.maxAttempts ?? 3;
    this.baseRetryMs = options.baseRetryMs ?? 1_000;
    this.maxRetryMs = options.maxRetryMs ?? 30_000;
    this.hooks = options.hooks ?? {};
  }

  async process(operationId: string, expectedAction: OperationAction): Promise<void> {
    if (!mongoose.isObjectIdOrHexString(operationId)) return;
    const now = this.now();
    const leaseToken = randomUUID();
    const operation = await OperationRecordModel.findOneAndUpdate(
      {
        _id: operationId,
        action: expectedAction,
        nextAttemptAt: { $lte: now },
        $or: [
          { status: 'PENDING' },
          { status: 'PROCESSING', leaseExpiresAt: { $lte: now } }
        ]
      },
      {
        $set: {
          status: 'PROCESSING',
          leaseToken,
          leaseExpiresAt: new Date(now.getTime() + this.leaseMs)
        },
        $inc: { attempts: 1 }
      },
      { returnDocument: 'after' }
    );
    if (!operation) return;

    await ProviderUsageAttemptModel.updateMany(
      { operationId: operation._id, status: 'STARTED' },
      { $set: { status: 'UNKNOWN', safeErrorCode: 'WORKER_RESTARTED', finishedAt: now } }
    );

    let selection: SelectionResult | undefined;
    let evaluated: ReturnType<typeof validateEvaluationResult> | undefined;
    let usage: AiUsageMetadata | undefined;
    let firstFollowUps: IInterviewQuestionFollowUp[] = [];
    let generationPromptVersion: string | null = null;

    try {
      if (expectedAction === 'GENERATE_QUESTIONS') {
        const interview = await InterviewSessionModel.findById(operation.targetId).lean();
        if (!interview) throw new Error('Missing interview aggregate');
        await this.startUsageAttempt(operation._id, operation.attempts, now);
        // P2-9: khong goi AI o buoc GENERATE nua — chon tu ngan hang cau hoi (B1-B6). AI chi con
        // duoc goi ben trong QuestionSelectionService nhu tang fallback cuoi (B6, tang 4).
        // strategy ADAPTIVE = phong van hoi thoai theo luot: chi chuan bi ke hoach + cau dau tien.
        const conversation = interview.setupData?.strategy === 'ADAPTIVE';
        selection = await this.questionSelectionService.selectForSession(
          interview.setupData,
          interview.userId?.toString() ?? '',
          operation.targetId.toString(),
          { conversation }
        );
        if (conversation && (!selection.slots || selection.questions.length === 0)) {
          throw new Error('Conversation plan is empty');
        }
        if (conversation && selection.questions[0]?.bankItemId) {
          firstFollowUps = (await this.questionSelectionService.loadBankFollowUps([selection.questions[0].bankItemId]))
            .get(selection.questions[0].bankItemId) ?? [];
        }
        usage = selection.usage;
        // M1: ghi phien ban prompt THAT (hang so trong code) neu buoc nay co goi AI; lay het tu ngan hang -> null.
        generationPromptVersion = (usage?.totalTokenCount ?? 0) > 0
          ? (interview.setupData?.fitAssessmentId ? INTERVIEW_PERSONALIZE_PROMPT_VERSION : PROMPT_VERSION)
          : null;
        await this.recordObservedUsage(operation._id, operation.attempts, usage);
      } else {
        const submission = await InterviewSubmissionModel.findOne({ operationId: operation._id }).lean();
        const allQuestions = await InterviewQuestionModel.find({ sessionId: operation.targetId })
          .sort({ order: 1 })
          .lean();
        // Phien hoi thoai: cham cac cau chinh + noi tiep co trong ban nop (bo cau ket CLOSING).
        // Phien bai thi: dung QUESTION_COUNT cau nhu cu.
        const conversational = allQuestions.some((question) => !!question.kind);
        const submittedIds = new Set((submission?.answers ?? []).map((answer) => answer.questionId.toString()));
        const questions = conversational
          ? allQuestions.filter((question) => question.kind !== 'CLOSING' && submittedIds.has(question._id.toString()))
          : allQuestions;
        const validSnapshot = conversational
          ? questions.length >= 1 && questions.length <= GRADED_TURNS_MAX && questions.length === submittedIds.size
          : questions.length === QUESTION_COUNT;
        if (!submission || !validSnapshot) throw new Error('Missing accepted submission snapshot');
        await this.startUsageAttempt(operation._id, operation.attempts, now);
        const answers = submission.answers.map((answer) => ({
          questionId: answer.questionId.toString(),
          candidateAnswer: answer.state === 'ANSWERED' ? answer.candidateAnswer ?? '' : ''
        }));
        const evaluationContext = await this.loadEvaluationContext(operation.targetId);
        const evaluationQuestions: EvaluationQuestion[] = questions.map((question) => ({
            id: question._id.toString(),
            content: question.content,
            // Phien JD+CV: gui giai doan, nhan ngu canh va y chinh can co de cham theo rubric.
            ...(question.phase ? { phase: question.phase } : {}),
            ...(question.provenance?.contextLabel ? { contextLabel: question.provenance.contextLabel } : {}),
            ...(question.expectedKeyPoints?.length
              ? { expectedKeyPoints: question.expectedKeyPoints.map((kp) => kp.label.en) }
              : {}),
            // Phien hoi thoai: cau noi tiep duoc cham cung ngu canh cau chinh.
            ...(question.kind ? { kind: question.kind } : {}),
            ...(question.parentQuestionId ? { parentQuestionId: question.parentQuestionId.toString() } : {}),
        }));
        // SCORE-1 (ADR 006): cung nguoi nop lai dung bai do -> dung lai ket qua cu, khong goi AI (cung diem, 0 token).
        const questionIds = evaluationQuestions.map((question) => question.id);
        const ownerId = (await InterviewSessionModel.findById(operation.targetId).select('userId').lean())?.userId?.toString() ?? '';
        const cacheKey = evaluationCacheKey({
          promptVersion: PROMPT_VERSION,
          engine: this.evaluationEngine(),
          questions: evaluationQuestions,
          answers,
          context: evaluationContext,
        });
        const cached = ownerId ? await readEvaluationCache(ownerId, cacheKey, questionIds) : null;
        let rawEvaluation: unknown;
        if (cached) {
          rawEvaluation = cached;
          usage = { promptTokenCount: 0, candidatesTokenCount: 0, totalTokenCount: 0 };
          logger.info('evaluation.cache_hit', { resourceType: 'interview', resourceId: operation.targetId.toString() });
        } else {
          const providerResult = await evaluateThroughBoundary(this.aiProvider, evaluationQuestions, answers, evaluationContext);
          rawEvaluation = providerResult.data;
          usage = providerResult.audit;
        }
        await this.recordObservedUsage(operation._id, operation.attempts, usage);
        // Diem tong tinh lai o day theo trong so giai doan (domain/interview/scoring.ts); cau bo trong = 0.
        const answeredIds = new Set(answers.filter((a) => a.candidateAnswer.trim()).map((a) => a.questionId));
        evaluated = validateEvaluationResult(
          rawEvaluation,
          questions.map((question) => ({
            id: question._id.toString(),
            phase: question.phase ?? null,
            kind: question.kind ?? null,
            answered: answeredIds.has(question._id.toString()),
          }))
        );
        if (!cached && ownerId) {
          await writeEvaluationCache(ownerId, cacheKey, PROMPT_VERSION, questionIds, rawEvaluation as EvaluationResult, this.now());
        }
        // P5-2 (15/12/2026): lo trinh hoc 0 token tu diem tung cau + y chinh con thieu + learningPlan cua Fit.
        evaluated = {
          ...evaluated,
          learningPath: await loadLearningPath(
            operation.targetId,
            questions as unknown as GradedQuestionDoc[],
            answers,
            new Map(evaluated.evaluations.map((item) => [item.questionId, item.score])),
          ),
        };
        // SCORE-1 (ADR 006): dem co lech giua diem AI va do phu y chinh (chi so luong, khong co noi dung).
        logger.info('evaluation.score_check', {
          resourceType: 'interview',
          resourceId: operation.targetId.toString(),
          ...summarizeScoreChecks(questions, answers, evaluated.evaluations),
        });
      }
    } catch (error) {
      // Chi ghi ma loi da phan loai, khong in object loi (co the chua output AI / gia tri du lieu).
      logger.error('job.failed', {
        resourceType: 'interview',
        resourceId: operation.targetId.toString(),
        attempt: operation.attempts,
        reasonCode: classifyProviderError(error).safeCode,
      });
      await this.handleProviderFailure(operation, leaseToken, error, usage);
      return;
    }

    await this.hooks.afterProviderBeforeCommit?.(operation._id.toString());
    let finalVersion: number | undefined;
    try {
      finalVersion = expectedAction === 'GENERATE_QUESTIONS'
        ? await this.commitGeneratedQuestions(operation, leaseToken, selection!, usage!, firstFollowUps, generationPromptVersion)
        : await this.commitEvaluation(operation, leaseToken, evaluated!, usage!);
    } catch (error) {
      // Commit errors (e.g. schema validation) must settle the operation too; otherwise it stays
      // PROCESSING, the lease expires and the outbox redelivers it forever.
      // Loi Mongoose (vd ValidationError) co the kem gia tri truong trong message -> chi ghi ten loai loi.
      logger.error('job.failed', {
        resourceType: 'interview',
        resourceId: operation.targetId.toString(),
        attempt: operation.attempts,
        reasonCode: `COMMIT_${error instanceof Error ? error.name : 'UNKNOWN'}`.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 60),
      });
      await this.handleProviderFailure(operation, leaseToken, error, usage);
      return;
    }
    if (finalVersion === undefined) return;

    this.eventPublisher.publish('STATE_CHANGED', {
      interviewId: operation.targetId.toString(),
      status: expectedAction === 'GENERATE_QUESTIONS' ? 'IN_PROGRESS' : 'COMPLETED',
      version: finalVersion,
      updatedAt: this.now()
    });
    await this.hooks.afterCommitBeforeAck?.(operation._id.toString());
  }

  // Provider + model + nhiet do cua lan cham: mot phan khoa bo dem (doi model thi khong dung lai diem cu).
  // getEnv co the nem loi khi env thieu (vd test dung processor rieng) -> de trong model / nhiet do, khong lam hong viec
  // cham (AIP-53: chi getEnv duoc doc bien moi truong). Ten provider van nam trong khoa.
  private evaluationEngine(): string {
    let model = '';
    let temperature = '';
    try {
      const env = getEnv();
      model = env.GEMINI_MODEL;
      temperature = String(env.GEMINI_TEMPERATURE);
    } catch {
      // env chua hop le: giu chuoi rong
    }
    return `${this.aiProvider.constructor?.name ?? 'provider'}:${model}:${temperature}`;
  }

  private async startUsageAttempt(
    operationId: mongoose.Types.ObjectId,
    attempt: number,
    startedAt: Date
  ): Promise<void> {
    await ProviderUsageAttemptModel.create({
      operationId,
      attempt,
      status: 'STARTED',
      startedAt
    });
  }

  // Tom tat vi tri tu JD (chi khi phien co fitAssessmentId) + ngon ngu nhan xet (P3-11, moi phien).
  // 4.5: uu tien ban chup JD luu trong phien (khong doi khi JD bi sua / xoa); phien cu chua co ban chup -> tra JD song
  // qua FitAssessment (JD da xoa thi khong co ngu canh, cham nhu phien thu cong).
  private async loadEvaluationContext(sessionId: mongoose.Types.ObjectId): Promise<EvaluationContext | undefined> {
    const session = await InterviewSessionModel.findById(sessionId)
      .select('setupData.fitAssessmentId setupData.jdSnapshot setupData.language')
      .lean();
    // P3-11: AI chi viet nhan xet bang ngon ngu cua phien (mac dinh VI nhu schema phien).
    const language = session?.setupData?.language === 'EN' ? 'EN' : 'VI';
    const withLanguage = (context?: EvaluationContext): EvaluationContext => ({ ...(context ?? {}), feedbackLanguage: language });
    const snapshot = session?.setupData?.jdSnapshot;
    if (snapshot) {
      return withLanguage({
        position: snapshot.jobTitle ?? null,
        seniority: snapshot.seniority ?? null,
        mustHaveSkills: snapshot.mustHaveSkills ?? [],
      });
    }
    const fitAssessmentId = session?.setupData?.fitAssessmentId;
    if (!fitAssessmentId || !mongoose.isValidObjectId(fitAssessmentId)) return withLanguage();
    const assessment = await FitAssessment.findById(fitAssessmentId).select('jobProfileId').lean();
    if (!assessment) return withLanguage();
    const jd = await JobRequirementProfile.findById(assessment.jobProfileId).select('interviewInsights').lean();
    const insights = jd?.interviewInsights;
    if (!insights) return withLanguage();
    return withLanguage({
      position: insights.jobTitle ?? null,
      seniority: insights.seniority ?? null,
      mustHaveSkills: insights.mustHaveSkills ?? [],
    });
  }

  private async recordObservedUsage(
    operationId: mongoose.Types.ObjectId,
    attempt: number,
    usage: AiUsageMetadata
  ): Promise<void> {
    await ProviderUsageAttemptModel.updateOne(
      { operationId, attempt, status: { $in: ['STARTED', 'UNKNOWN'] } },
      { $set: { usage: usageFields(usage) } }
    );
  }

  private async commitGeneratedQuestions(
    operation: any,
    leaseToken: string,
    selection: SelectionResult,
    usage: AiUsageMetadata,
    firstFollowUps: IInterviewQuestionFollowUp[] = [],
    generationPromptVersion: string | null = null
  ): Promise<number | undefined> {
    return withTransaction(async (session) => {
      const claimed = await OperationRecordModel.findOne({
        _id: operation._id,
        status: 'PROCESSING',
        leaseToken
      }).session(session);
      if (!claimed) return undefined;

      // Phien hoi thoai: chi tao cau dau tien; cac chu de con lai nam trong conversation.plan
      // va duoc quyet dinh sau tung cau tra loi (ConversationService.answerTurn).
      let conversationState: ConversationState | null = null;
      if (selection.slots) {
        const firstId = new mongoose.Types.ObjectId();
        const interview = await InterviewSessionModel.findById(operation.targetId).select('userId').session(session).lean();
        await InterviewQuestionModel.insertMany(
          [
            toQuestionDoc(selection.questions[0], {
              id: firstId,
              sessionId: operation.targetId,
              ownerId: interview?.userId?.toString() ?? undefined,
              order: 1,
              answerVersion: operation.aggregateVersion,
              kind: 'MAIN',
              interviewerLead: greetingLead(),
              followUps: firstFollowUps,
              askedAt: this.now(),
            }),
          ],
          { session }
        );
        conversationState = buildInitialConversation(
          selection.questions,
          selection.slots,
          firstId.toString(),
          selection.cvSkillIds ?? null
        );
      } else await InterviewQuestionModel.insertMany(
        selection.questions.map((question) => ({
          sessionId: operation.targetId,
          order: question.order,
          difficulty: question.difficulty,
          content: question.content,
          candidateAnswer: null,
          answerVersion: operation.aggregateVersion,
          bankItemId: question.bankItemId,
          skillIds: question.skillIds,
          expectedKeyPoints: question.expectedKeyPoints,
          type: question.type,
          provenance: {
            source: question.provenance.source,
            requirementId: question.provenance.requirementId ?? null,
            cvProjectIndex: question.provenance.cvProjectIndex ?? null,
            cvClaimKey: question.provenance.cvClaimKey ?? null,
            contextLabel: question.provenance.contextLabel ?? null
          },
          phase: question.phase ?? null
        })),
        { session }
      );

      const transition = await InterviewSessionModel.updateOne(
        {
          _id: operation.targetId,
          status: 'GENERATING',
          version: operation.aggregateVersion,
          activeOperationId: operation._id
        },
        {
          $set: {
            status: 'IN_PROGRESS',
            activeOperationId: null,
            safeErrorCode: null,
            'aiPromptVersions.generation': generationPromptVersion,
            ...(conversationState ? { conversation: conversationState } : {})
          },
          $inc: {
            version: 1,
            'metadata.promptTokens': usage.promptTokenCount,
            'metadata.candidatesTokens': usage.candidatesTokenCount,
            'metadata.totalTokens': usage.totalTokenCount
          }
        },
        { session }
      );
      if (transition.modifiedCount !== 1) throw new Error('Stale generation operation');

      await this.finishAccounting(operation, leaseToken, usage, session, operation.targetId);
      return operation.aggregateVersion + 1;
    });
  }

  private async commitEvaluation(
    operation: any,
    leaseToken: string,
    evaluation: ReturnType<typeof validateEvaluationResult>,
    usage: AiUsageMetadata
  ): Promise<number | undefined> {
    return withTransaction(async (session) => {
      const claimed = await OperationRecordModel.findOne({
        _id: operation._id,
        status: 'PROCESSING',
        leaseToken
      }).session(session);
      if (!claimed) return undefined;

      const submission = await InterviewSubmissionModel.findOne({ operationId: operation._id }).session(session);
      if (!submission || submission.status === 'COMPLETED') return undefined;
      const resultId = new mongoose.Types.ObjectId();
      await new InterviewEvaluationResultModel({
        _id: resultId,
        sessionId: operation.targetId,
        submissionVersion: submission.submissionVersion,
        operationId: operation._id,
        evaluations: evaluation.evaluations,
        overallScore: evaluation.overallScore,
        dimensions: evaluation.dimensions,
        learningPath: evaluation.learningPath
      }).save({ session });

      await InterviewQuestionModel.bulkWrite(
        evaluation.evaluations.map((item) => ({
          updateOne: {
            filter: { _id: item.questionId, sessionId: operation.targetId },
            update: { $set: { feedback: item.feedback, score: item.score } }
          }
        })),
        { session }
      );

      const completedAt = this.now();
      const transition = await InterviewSessionModel.updateOne(
        {
          _id: operation.targetId,
          status: 'EVALUATING',
          version: operation.aggregateVersion,
          activeOperationId: operation._id
        },
        {
          $set: {
            status: 'COMPLETED',
            activeOperationId: null,
            safeErrorCode: null,
            // C1: da co diem chinh thuc -> bo diem so bo (neu phien tung cham loi roi duoc cham lai).
            provisionalEvaluation: null,
            // M1: ket qua cham truy vet duoc ve dung phien ban prompt cham diem trong code.
            'aiPromptVersions.evaluation': PROMPT_VERSION,
            overallScore: evaluation.overallScore,
            dimensions: evaluation.dimensions,
            learningPath: evaluation.learningPath,
            terminalAt: completedAt,
            contentPurgeAt: new Date(completedAt.getTime() + 30 * DAY_MS),
            recordPurgeAt: new Date(completedAt.getTime() + 365 * DAY_MS)
          },
          $inc: {
            version: 1,
            'metadata.promptTokens': usage.promptTokenCount,
            'metadata.candidatesTokens': usage.candidatesTokenCount,
            'metadata.totalTokens': usage.totalTokenCount
          }
        },
        { session }
      );
      if (transition.modifiedCount !== 1) throw new Error('Stale evaluation operation');

      await InterviewSubmissionModel.updateOne(
        { _id: submission._id, status: { $in: ['ACCEPTED', 'EVALUATING'] } },
        { $set: { status: 'COMPLETED', resultRef: resultId } },
        { session }
      );
      await this.finishAccounting(operation, leaseToken, usage, session, resultId);
      return operation.aggregateVersion + 1;
    });
  }

  private async finishAccounting(
    operation: any,
    leaseToken: string,
    usage: AiUsageMetadata,
    session: ClientSession,
    responseRef: mongoose.Types.ObjectId
  ): Promise<void> {
    const usageDocument = usageFields(usage);
    await UserQuotaLedgerModel.updateOne(
      { operationId: operation._id, status: 'RESERVED' },
      { $set: { status: 'SETTLED', usage: usageDocument } },
      { session }
    );
    await ProviderUsageAttemptModel.updateOne(
      { operationId: operation._id, attempt: operation.attempts, status: 'STARTED' },
      { $set: { status: 'SUCCEEDED', usage: usageDocument, finishedAt: this.now() } },
      { session }
    );
    await OperationRecordModel.updateOne(
      { _id: operation._id, status: 'PROCESSING', leaseToken },
      {
        $set: {
          status: 'SUCCEEDED',
          responseRef,
          expiresAt: new Date(this.now().getTime() + 7 * DAY_MS)
        },
        $unset: { leaseToken: 1, leaseExpiresAt: 1 }
      },
      { session }
    );
  }

  // C1: diem so bo 0 token cho dung tap cau se duoc cham (cung bo loc voi nhanh SUBMIT_ANSWERS cua process).
  // Loi o day KHONG duoc chan duong chuyen FAILED -> nuot loi, tra null (giao dien chi mat diem so bo).
  private async computeProvisionalEvaluation(operation: any): Promise<ProvisionalEvaluation | null> {
    try {
      const submission = await InterviewSubmissionModel.findOne({ operationId: operation._id }).lean();
      if (!submission) return null;
      const allQuestions = await InterviewQuestionModel.find({ sessionId: operation.targetId }).sort({ order: 1 }).lean();
      const conversational = allQuestions.some((question) => !!question.kind);
      const submittedIds = new Set(submission.answers.map((answer) => answer.questionId.toString()));
      const graded = conversational
        ? allQuestions.filter((question) => question.kind !== 'CLOSING' && submittedIds.has(question._id.toString()))
        : allQuestions;
      return buildProvisionalEvaluation(
        graded.map((question) => ({
          id: question._id.toString(),
          phase: question.phase ?? null,
          kind: question.kind ?? null,
          content: question.content ?? null,
          type: question.type ?? null,
          expectedKeyPoints: question.expectedKeyPoints ?? [],
        })),
        submission.answers.map((answer) => ({
          questionId: answer.questionId.toString(),
          state: answer.state,
          candidateAnswer: answer.candidateAnswer ?? null,
        })),
        this.now()
      );
    } catch {
      return null;
    }
  }

  private async handleProviderFailure(
    operation: any,
    leaseToken: string,
    error: unknown,
    usage?: AiUsageMetadata
  ): Promise<void> {
    const failure = classifyProviderError(error);
    const now = this.now();
    if (failure.retryable && operation.attempts < this.maxAttempts) {
      const exponential = Math.min(
        this.maxRetryMs,
        this.baseRetryMs * (2 ** Math.max(0, operation.attempts - 1))
      );
      const delay = Math.min(this.maxRetryMs, exponential + Math.floor(this.random() * this.baseRetryMs));
      const nextAttemptAt = new Date(now.getTime() + delay);
      await withTransaction(async (session) => {
        await ProviderUsageAttemptModel.updateOne(
          { operationId: operation._id, attempt: operation.attempts, status: 'STARTED' },
          {
            $set: {
              status: 'FAILED',
              safeErrorCode: failure.safeCode,
              finishedAt: now,
              ...(usage ? { usage: usageFields(usage) } : {})
            }
          },
          { session }
        );
        await OperationRecordModel.updateOne(
          { _id: operation._id, status: 'PROCESSING', leaseToken },
          {
            $set: { status: 'PENDING', safeErrorCode: failure.safeCode, nextAttemptAt },
            $unset: { leaseToken: 1, leaseExpiresAt: 1 }
          },
          { session }
        );
        await OutboxEventModel.updateOne(
          { operationId: operation._id },
          {
            $set: { status: 'PENDING', safeErrorCode: failure.safeCode, nextAttemptAt },
            $unset: { leaseToken: 1, leasedUntil: 1, publishedAt: 1 }
          },
          { session }
        );
      });
      return;
    }

    const safeCode = failure.retryable ? 'AI_RETRY_EXHAUSTED' : failure.safeCode;
    // C1: cham diem that bai han -> tinh diem so bo 0 token TRUOC transaction (chi doc DB). Phien van FAILED
    // (failedStage EVALUATION) nhung giu ban nop, nguoi dung xem lai duoc va bam "Cham lai" (retryEvaluation).
    const provisionalEvaluation = operation.action === 'SUBMIT_ANSWERS'
      ? await this.computeProvisionalEvaluation(operation)
      : null;
    const failedVersion = await withTransaction(async (session) => {
      await ProviderUsageAttemptModel.updateOne(
        { operationId: operation._id, attempt: operation.attempts, status: 'STARTED' },
        {
          $set: {
            status: 'FAILED',
            safeErrorCode: safeCode,
            finishedAt: now,
            ...(usage ? { usage: usageFields(usage) } : {})
          }
        },
        { session }
      );
      await UserQuotaLedgerModel.updateOne(
        { operationId: operation._id, status: 'RESERVED' },
        { $set: { status: 'RELEASED' } },
        { session }
      );
      if (operation.action === 'GENERATE_QUESTIONS') {
        // Hoan luot quota phong van NGAY: middleware da chot luot khi tra 202 (truoc khi goi AI), nen worker
        // sinh cau that bai han thi phai tra lai, nguoi dung khong mat mot buoi vi loi phia he thong.
        // Nhan ca RESERVED (worker loi truoc khi response kip chot). Chi khop dung 1 luot dang giu/da chot
        // va used > 0 -> chay lai (redelivery) khong hoan hai lan. Cham diem loi KHONG hoan (da co cham lai, C1).
        await InterviewQuotaModel.updateOne(
          {
            userId: operation.actorId.toString(),
            used: { $gt: 0 },
            reservations: {
              $elemMatch: {
                key: interviewGenerateQuotaKey(operation.targetId.toString()),
                status: { $in: ['RESERVED', 'COMMITTED'] }
              }
            }
          },
          {
            $inc: { used: -1 },
            $set: { 'reservations.$[reservation].status': 'REFUNDED' }
          },
          {
            arrayFilters: [{
              'reservation.key': interviewGenerateQuotaKey(operation.targetId.toString()),
              'reservation.status': { $in: ['RESERVED', 'COMMITTED'] }
            }],
            session
          }
        );
      }
      await OperationRecordModel.updateOne(
        { _id: operation._id, status: 'PROCESSING', leaseToken },
        {
          $set: {
            status: 'FAILED',
            safeErrorCode: safeCode,
            expiresAt: new Date(now.getTime() + 7 * DAY_MS)
          },
          $unset: { leaseToken: 1, leaseExpiresAt: 1 }
        },
        { session }
      );
      await OutboxEventModel.updateOne(
        { operationId: operation._id },
        { $set: { status: 'FAILED', safeErrorCode: safeCode } },
        { session }
      );
      const transition = await InterviewSessionModel.updateOne(
        {
          _id: operation.targetId,
          version: operation.aggregateVersion,
          activeOperationId: operation._id
        },
        {
          $set: {
            status: 'FAILED',
            activeOperationId: null,
            failedStage: operation.action === 'GENERATE_QUESTIONS' ? 'GENERATION' : 'EVALUATION',
            safeErrorCode: safeCode,
            ...(provisionalEvaluation ? { provisionalEvaluation } : {}),
            terminalAt: now,
            contentPurgeAt: new Date(now.getTime() + 30 * DAY_MS),
            recordPurgeAt: new Date(now.getTime() + 365 * DAY_MS)
          },
          $inc: { version: 1 }
        },
        { session }
      );
      if (operation.action === 'SUBMIT_ANSWERS') {
        await InterviewSubmissionModel.updateOne(
          { operationId: operation._id },
          { $set: { status: 'FAILED', safeErrorCode: safeCode } },
          { session }
        );
      }
      return transition.modifiedCount === 1 ? operation.aggregateVersion + 1 : undefined;
    });

    if (failedVersion !== undefined) {
      this.eventPublisher.publish('STATE_CHANGED', {
        interviewId: operation.targetId.toString(),
        status: 'FAILED',
        version: failedVersion,
        updatedAt: now
      });
    }
  }
}
