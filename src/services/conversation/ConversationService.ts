// Tác dụng: `answerTurn`: nhận một câu trả lời, AnswerAssessor (0 token) → TurnDecider → câu tiếp theo
//   (bank follow-up / AI probe ≤ 2 / chủ đề kế tiếp / câu kết); lượt cuối gọi `enqueueEvaluation` để
//   chấm qua outbox.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts answerTurn (POST /interviews/:id/turns).
 * answerTurn đi qua 5 bước (đánh số trong thân hàm): chống gửi lặp → kiểm tra trạng thái → planNext (quyết định lượt,
 * ngoài transaction vì có thể gọi AI) → một transaction ghi mọi thay đổi → trả câu hỏi kế tiếp.
 * planNext: DemonstratedSkillDetector → AnswerAssessor.assessAnswer (độ phủ, 0 token)
 *   → discovery/skill-evidence.ts (F-03: CONFIRMED/INFLATED/HIDDEN theo chất lượng câu trả lời + kỹ năng CV) → TurnDecider.decideTurn
 *   → FOLLOW_UP: buildFollowUp (ngân hàng → AI probe ≤ 2/phiên → câu mẫu)
 *   → NEXT: replan (AdaptivePlanner đổi độ khó) + resolveNextMain (chọn câu cho ô kế tiếp)
 *   → CLOSING: câu kết (không chấm)   → FINISH: lượt cuối, enqueueEvaluation đưa lệnh chấm vào Outbox.
 * CLARIFY-1 (14/12/2026): giữa bước 2 và 3, clarification-responder.respondToClarification xem tin nhắn có phải ứng viên
 *   HỎI LẠI về câu hỏi không. Có → clarify(): ghi lời làm rõ vào câu hiện tại (KHÔNG tính là trả lời, không chấm, không
 *   đổi kế hoạch), version + 1, trả action CLARIFY với chính câu đang hỏi. Không → đi tiếp bước 3 như cũ.
 * REDIRECT-1 (14/12/2026): ngay sau đó, off-topic-redirect.checkOffTopic xem câu trả lời có LẠC ĐỀ không (lọc 0 token,
 *   AI xác nhận). Lạc đề → người phỏng vấn nhắc lại câu hỏi (câu mẫu), lưu như một lần "làm rõ" outcome REDIRECTED
 *   (không tính lượt hỏi lại), trả action CLARIFY; mỗi câu tối đa 1 lần, mỗi phiên tối đa 3 lần.
 * CLOSE-1 (14/12/2026): lượt câu kết (luôn FINISH) → closing-responder.respondToClosing: ứng viên có hỏi thì người
 *   phỏng vấn trả lời dựa trên JD (AI + hậu kiểm, lỗi → câu mẫu), rồi chào kết; lưu interviewerReply vào câu kết và trả
 *   `closingReply` để phòng phỏng vấn hiện / đọc lời chào trước khi sang màn hình chấm điểm.
 * → Đọc tiếp: AnswerAssessor.ts, TurnDecider.ts, selection/AdaptivePlanner.ts. Mục 3.8 trong tài liệu.
 */
import mongoose from 'mongoose';
import { inject, injectable } from 'tsyringe';
import { AppError } from '../../utils/AppError';
import { IAiProvider, AiUsageMetadata } from '../../domain/interview/types';
import { ConversationSlotState, ConversationState, ConversationSummary } from '../../domain/interview/conversation';
import { MAX_AI_PROBES, MAX_FOLLOW_UPS } from '../../domain/interview/constants';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { IInterviewQuestionFollowUp, InterviewQuestionModel } from '../../models/interview-question.model';
import { OperationRecordModel } from '../../models/operation-record.model';
import { SubmissionAnswerState } from '../../models/interview-submission.model';
import { InterviewQuestionEntity } from '../../repositories/interfaces/IInterviewRepository';
import { QuestionSelectionService } from '../selection/QuestionSelectionService';
import { CvGroundedQuestionBuilder } from '../selection/CvGroundedQuestionBuilder';
import { AdaptivePlanner } from '../selection/AdaptivePlanner';
import { InterviewPhase, QuestionSource, SelectedQuestion } from '../selection/types';
import { QuestionBankItemType } from '../../models/question-bank-item.model';
import { DemonstratedSkillDetector, DemonstratedSkillSignal } from '../discovery/DemonstratedSkillDetector';
import { mergeSkillEvidence, turnSkillEvidence } from '../discovery/skill-evidence';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { INTERVIEW_PROBE_PROMPT_VERSION, probeQuestionSafely } from '../ai/interview-probe-prompt';
import {
  canonicalize,
  enqueueEvaluation,
  isDuplicateKeyError,
  sha256,
  transaction,
} from '../interview/InterviewWorkflowService';
import { assessAnswer, AnswerAssessment } from './AnswerAssessor';
import { decideTurn, FollowUpSource, isAiProbePriority, isGreyZone, recentScoreFor, TurnDecision } from './TurnDecider';
import { AnswerQuality, fallbackFollowUp, followUpLead, Line, transitionLead } from './interviewer-lines';
import { questionFromDraft, toQuestionDoc } from './conversation-builder';
import { summarizeConversation } from './conversation-summary';
import { respondToClarification } from './clarification-responder';
import { checkOffTopic } from './off-topic-redirect';
import { INTERVIEW_RELEVANCE_PROMPT_VERSION } from '../ai/interview-relevance-prompt';
import { ClosingFacts, INTERVIEW_CLOSING_PROMPT_VERSION } from '../ai/interview-closing-prompt';
import { ClosingResult, respondToClosing } from './closing-responder';
import FitAssessment from '../../models/fit-assessment.model';
import JobRequirementProfile from '../../models/job-requirement-profile.model';
import Role from '../../models/role.model';
import Level from '../../models/level.model';
import Technology from '../../models/technology.model';
import { logger } from '../../infrastructure/logging/logger';
import { classifyProviderError } from '../ai/provider-errors';
import { ClarificationIntent } from './clarification-detector';
import { ClarificationView, toClarificationViews } from '../../repositories/interfaces/IInterviewRepository';
import type { IInterviewQuestionClarification } from '../../models/interview-question.model';

const TURN_ROUTE = '/api/v1/interviews/:id/turns';
// Luot cuoi tao them mot OperationRecord SUBMIT_ANSWERS (cham diem qua outbox) — route rieng de
// khong dung chung khoa idempotency voi luot.
const TURN_EVALUATE_ROUTE = '/api/v1/interviews/:id/turns#evaluate';
const PROBE_OPERATION = 'AI_PROBE';
// PROBE-1 (14/12/2026): 6 s -> 12 s. Do tren Vertex (gemini-3.8-flash) 14/12: trung vi 8,6-11,7 s, phan lon qua 6 s nen
// gan nhu luon roi ve cau mau. 12 s cung muc voi AI lam ro (CLARIFY_TIMEOUT_MS); qua 12 s van dung cau kho / cau mau.
const PROBE_TIMEOUT_MS = 12000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DIFFICULTY_SHIFT = 2;

export interface TurnInput {
  questionId: string;
  candidateAnswer?: string;
  skipped?: boolean;
  // P4-21: cach nhap cau tra loi; chi luu de thong ke.
  inputMode?: 'TEXT' | 'VOICE' | 'MIXED';
  // CLARIFY-1: AUTO (mac dinh) = server tu nhan ra cau hoi lai; CLARIFY = ung vien bam "Hoi lai"; ANSWER = chac chan
  // la cau tra loi (het gio tu gui, "gui lai nhu cau tra loi").
  intent?: ClarificationIntent;
}

// CLARIFY: ung vien hoi lai ve cau hoi, nguoi phong van lam ro; cau hien tai giu nguyen (chua tra loi).
export type TurnAction = TurnDecision['action'] | 'CLARIFY';

export interface TurnResponse {
  action: TurnAction;
  replayed: boolean;
  status: string;
  version: number;
  conversation: ConversationSummary | null;
  // Cau hoi tiep theo (null khi FINISH): khong kem expectedKeyPoints/followUps.
  nextQuestion: InterviewQuestionEntity | null;
  // CLARIFY-1: chi co khi action = CLARIFY (nextQuestion khi do la chinh cau dang hoi).
  clarification?: ClarificationView | null;
  // CLOSE-1: chi co o luot cau ket (action FINISH): loi cuoi cua nguoi phong van (tra loi cau hoi + chao ket).
  closingReply?: { en: string; vi: string } | null;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const clampDifficulty = (value: number) => clamp(Math.round(value), 1, 5);

// H1: noi dung cau chinh cua mot cau noi tiep (en, vi), de AnswerAssessor khong tinh tu ma nguoi hoi da noi ra.
function parentTextOf(questions: any[], followUp: any): Array<string | undefined> {
  const parent = questions.find((q) => String(q._id) === String(followUp.parentQuestionId));
  return parent ? [parent.content?.en, parent.content?.vi] : [];
}

// PROBE-1: ma ly do AI probe that bai (chi ma co dinh, khong lay message cua provider).
// REDIRECT-1: dung chung cho kiem tra lac de (AI_RELEVANCE_TIMEOUT).
export function probeFailureReason(error: unknown): string {
  if (error instanceof Error && /^AI_[A-Z_]+_TIMEOUT$/.test(error.message)) return 'AI_TIMEOUT';
  return classifyProviderError(error).safeCode;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_PROBE_TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export function toQuestionEntity(doc: any): InterviewQuestionEntity {
  return {
    id: doc._id.toString(),
    sessionId: doc.sessionId.toString(),
    order: doc.order,
    difficulty: doc.difficulty,
    content: doc.content,
    candidateAnswer: doc.candidateAnswer ?? null,
    answerVersion: doc.answerVersion ?? 0,
    feedback: doc.feedback ?? null,
    score: doc.score ?? null,
    phase: doc.phase ?? null,
    contextLabel: doc.provenance?.contextLabel ?? null,
    source: doc.provenance?.source ?? null,
    requirementId: doc.provenance?.requirementId ?? null,
    kind: doc.kind ?? null,
    parentQuestionId: doc.parentQuestionId ? doc.parentQuestionId.toString() : null,
    interviewerLead: doc.interviewerLead ?? null,
    askedAt: doc.askedAt ?? null,
    answeredAt: doc.answeredAt ?? null,
    clarifications: toClarificationViews(doc.clarifications),
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

interface PlannedNext {
  decision: TurnDecision;
  nextQuestion: SelectedQuestion | null;
  nextKind: 'MAIN' | 'FOLLOW_UP' | 'CLOSING' | null;
  parentQuestionId: string | null;
  lead: Line | null;
  followUps: IInterviewQuestionFollowUp[];
  state: ConversationState;
  probeUsage: AiUsageMetadata | null;
  // Do phu cuc bo cua cau vua tra loi (null voi cau ket).
  answeredCoverage: number | null;
}

// Phong van hoi thoai theo luot (P4-2/P4-3): nhan MOT cau tra loi, danh gia cuc bo 0 token, quyet dinh
// hoi noi tiep / chuyen chu de / cau ket / ket thuc, va tra ngay cau hoi tiep theo.
@injectable()
export class ConversationService {
  constructor(
    @inject(QuestionSelectionService) private readonly selectionService: QuestionSelectionService,
    @inject(CvGroundedQuestionBuilder) private readonly questionBuilder: CvGroundedQuestionBuilder,
    @inject(DemonstratedSkillDetector) private readonly skillDetector: DemonstratedSkillDetector,
    @inject(AdaptivePlanner) private readonly adaptivePlanner: AdaptivePlanner,
    @inject(AiAvailabilityService) private readonly aiAvailability: AiAvailabilityService,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider
  ) {}

  async answerTurn(
    sessionId: string,
    actorId: string,
    idempotencyKey: string,
    expectedVersion: number,
    input: TurnInput
  ): Promise<TurnResponse> {
    if (!mongoose.isObjectIdOrHexString(sessionId) || !mongoose.isObjectIdOrHexString(input.questionId)) {
      throw new AppError('Định danh không hợp lệ', 400, 'VALIDATION_ERROR');
    }
    if (!mongoose.isObjectIdOrHexString(actorId)) {
      throw new AppError('Định danh không hợp lệ', 400, 'AUTH_UNAUTHORIZED');
    }
    // Bước 1: chống gửi lặp. Dấu vân tay = băm (phiên, version, câu hỏi, nội dung trả lời). Cùng Idempotency-Key và
    // cùng dấu vân tay (VD mất mạng gửi lại) → trả lại đúng kết quả lần trước, không tạo lượt mới.
    const answerText = input.skipped ? '' : (input.candidateAnswer ?? '').trim();
    const skipped = input.skipped === true || answerText.length === 0;
    const keyHash = sha256(idempotencyKey);
    const fingerprint = sha256(
      canonicalize({
        action: 'ANSWER_TURN',
        targetId: sessionId,
        expectedVersion,
        questionId: input.questionId,
        skipped,
        answer: skipped ? null : answerText,
        intent: input.intent ?? 'AUTO',
      })
    );

    const replay = await this.findReplay(actorId, keyHash, fingerprint);
    if (replay) return this.replayResponse(sessionId, replay);

    // Bước 2: kiểm tra trạng thái. Phải đúng chủ phiên, phiên hội thoại, IN_PROGRESS, version khớp và đang hỏi đúng câu
    // này; lệch bất kỳ điều gì (tab khác đã trả lời, gửi câu cũ) → 409 STATE_CONFLICT để client tải lại phiên.
    // --- Doc trang thai + quyet dinh luot (ngoai transaction; AI probe neu co cung o day).
    const session = await InterviewSessionModel.findById(sessionId).lean();
    if (!session) throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
    if (String(session.userId ?? '') !== actorId) {
      throw new AppError('Bạn không có quyền truy cập phiên phỏng vấn này', 403, 'AUTH_FORBIDDEN');
    }
    const conversation = session.conversation;
    if (!conversation) {
      throw new AppError('Phiên này không phải phiên phỏng vấn hội thoại', 409, 'NOT_CONVERSATION_SESSION');
    }
    if (
      session.status !== 'IN_PROGRESS' ||
      session.version !== expectedVersion ||
      conversation.stage === 'DONE' ||
      conversation.currentQuestionId !== input.questionId
    ) {
      throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
    }

    const questions = await InterviewQuestionModel.find({ sessionId }).sort({ order: 1 }).lean();
    const current = questions.find((q) => q._id.toString() === input.questionId);
    if (!current || current.answeredAt) {
      throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
    }

    // CLARIFY-1: ứng viên hỏi lại về câu hỏi (không phải trả lời) → người phỏng vấn làm rõ, câu hiện tại giữ nguyên.
    // Câu kết (CLOSING) là lúc ứng viên hỏi nhà tuyển dụng nên không xét.
    let extraUsage: AiUsageMetadata | null = null;
    if (!skipped && (current.kind ?? 'MAIN') !== 'CLOSING') {
      const clarified = await respondToClarification(
        { aiProvider: this.aiProvider, aiAvailability: this.aiAvailability },
        {
          message: answerText,
          intent: input.intent ?? 'AUTO',
          inputMode: input.inputMode ?? 'TEXT',
          question: {
            content: current.content,
            expectedKeyPoints: (current.expectedKeyPoints ?? []).map((kp: any) => ({
              label: kp.label,
              weight: kp.weight,
              aliases: kp.aliases ?? [],
              misconceptions: kp.misconceptions ?? [],
            })),
            phase: current.phase ?? null,
            contextLabel: current.provenance?.contextLabel ?? null,
            parentText: current.kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [],
            clarifications: current.clarifications ?? [],
          },
          sessionClarificationsUsed: conversation.clarificationsUsed ?? 0,
          language: session.setupData?.language === 'EN' ? 'EN' : 'VI',
          now: new Date(),
        }
      );
      if (clarified.handled) {
        return this.clarify({
          session,
          conversation,
          current,
          actorId,
          keyHash,
          fingerprint,
          expectedVersion,
          entry: clarified.entry,
          countsTowardLimit: clarified.countsTowardLimit,
          usage: clarified.usage,
        });
      }
      // AI xac nhan day la cau tra loi: token da dung van cong vao phien.
      extraUsage = clarified.usage;

      // REDIRECT-1: cau tra loi lac de -> keo lai ve cau hoi (cau hien tai giu nguyen, khong luu lam cau tra loi).
      const keyPoints = (current.expectedKeyPoints ?? []).map((kp: any) => ({
        label: kp.label,
        weight: kp.weight,
        aliases: kp.aliases ?? [],
        misconceptions: kp.misconceptions ?? [],
      }));
      const quick = assessAnswer({
        answer: answerText,
        expectedKeyPoints: keyPoints,
        questionText: [current.content?.en, current.content?.vi, ...(current.kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [])],
        phase: current.phase ?? null,
        questionType: current.type ?? null,
      });
      const parent = current.kind === 'FOLLOW_UP' ? questions.find((q) => String(q._id) === String(current.parentQuestionId)) : null;
      const redirectStartedAt = Date.now();
      const redirect = await checkOffTopic(
        { aiProvider: this.aiProvider, aiAvailability: this.aiAvailability },
        {
          answer: answerText,
          intent: input.intent ?? 'AUTO',
          inputMode: input.inputMode ?? 'TEXT',
          question: {
            kind: current.kind ?? 'MAIN',
            phase: current.phase ?? null,
            content: current.content,
            mainContent: parent?.content ?? null,
            hasKeyPoints: keyPoints.length > 0,
            clarifications: current.clarifications ?? [],
          },
          assessment: quick,
          keyPointCount: keyPoints.length,
          sessionRedirectsUsed: questions.reduce(
            (n, q) => n + (q.clarifications ?? []).filter((c: any) => c.outcome === 'REDIRECTED').length,
            0
          ),
          language: session.setupData?.language === 'EN' ? 'EN' : 'VI',
          now: new Date(),
        }
      );
      extraUsage = sumUsage(extraUsage, redirect.usage);
      if (!redirect.redirect && redirect.failure !== undefined) {
        logger.warn('ai.redirect_check_failed', {
          reasonCode: probeFailureReason(redirect.failure),
          durationMs: redirect.durationMs ?? Date.now() - redirectStartedAt,
          resourceType: 'interview',
          resourceId: String(session._id),
          promptVersion: INTERVIEW_RELEVANCE_PROMPT_VERSION,
        });
      }
      if (redirect.redirect) {
        return this.clarify({
          session,
          conversation,
          current,
          actorId,
          keyHash,
          fingerprint,
          expectedVersion,
          entry: redirect.entry,
          countsTowardLimit: false,
          usage: extraUsage,
        });
      }
    }

    // CLOSE-1: câu kết → trả lời câu hỏi của ứng viên (nếu có) + chào kết. Gọi AI NGOÀI transaction như probe.
    let closing: ClosingResult | null = null;
    if ((current.kind ?? 'MAIN') === 'CLOSING') {
      closing = await respondToClosing(
        { aiProvider: this.aiProvider, aiAvailability: this.aiAvailability },
        {
          message: answerText,
          skipped,
          facts: skipped ? {} : await this.closingFacts(session),
          language: session.setupData?.language === 'EN' ? 'EN' : 'VI',
        }
      );
      extraUsage = sumUsage(extraUsage, closing.usage);
      if (closing.failure !== undefined || closing.rejected) {
        logger.warn('ai.closing_reply_failed', {
          reasonCode: closing.rejected ? 'UNGROUNDED_REPLY' : probeFailureReason(closing.failure),
          durationMs: closing.durationMs ?? 0,
          resourceType: 'interview',
          resourceId: String(session._id),
          promptVersion: INTERVIEW_CLOSING_PROMPT_VERSION,
        });
      }
    }

    // Bước 3: quyết định lượt tiếp theo (chấm độ phủ, chọn FOLLOW_UP/NEXT/CLOSING/FINISH, dựng câu hỏi kế tiếp).
    // Làm NGOÀI transaction vì có thể gọi AI (probe, tối đa PROBE_TIMEOUT_MS): không giữ transaction mở trong lúc chờ.
    const planned = await this.planNext(session, conversation, questions, current, answerText, skipped);
    const now = new Date();
    const nextId = planned.nextQuestion ? new mongoose.Types.ObjectId() : null;
    const nextOrder = Math.max(0, ...questions.map((q) => q.order)) + 1;
    if (nextId) planned.state.currentQuestionId = nextId.toString();
    const nextDoc =
      planned.nextQuestion && nextId
        ? toQuestionDoc(planned.nextQuestion, {
            id: nextId,
            sessionId: session._id,
            ownerId: actorId,
            order: nextOrder,
            answerVersion: expectedVersion + 1,
            kind: planned.nextKind!,
            parentQuestionId: planned.parentQuestionId,
            interviewerLead: planned.lead,
            followUps: planned.followUps,
            askedAt: now,
          })
        : null;
    if (nextDoc && planned.nextKind === 'MAIN' && planned.decision.action === 'NEXT') {
      // Gan id cau hoi vao o ke hoach tuong ung.
      const slot = planned.state.plan.find((s) => s.questionId === '__PENDING__');
      if (slot) slot.questionId = nextId!.toString();
    }
    const finishing = planned.decision.action === 'FINISH';

    // Luot cuoi: tap cau duoc cham (MAIN + FOLLOW_UP, bo CLOSING) va cau tra loi da luu.
    const gradedAnswers = finishing
      ? questions
          .filter((q) => q.kind === 'MAIN' || q.kind === 'FOLLOW_UP')
          .map((q) => {
            const text = (q.candidateAnswer ?? '').trim();
            return text
              ? { questionId: q._id.toString(), state: 'ANSWERED' as SubmissionAnswerState, candidateAnswer: text.slice(0, 5000) }
              : { questionId: q._id.toString(), state: 'SKIPPED' as SubmissionAnswerState };
          })
      : [];
    if (finishing && gradedAnswers.length === 0) {
      throw new AppError('Phiên chưa có câu trả lời nào để chấm', 409, 'STATE_CONFLICT');
    }

    // Bước 4: ghi MỌI thay đổi trong một transaction: OperationRecord của lượt → lưu câu trả lời → chèn câu kế tiếp
    // → (lượt cuối) enqueueEvaluation tạo lệnh chấm điểm qua Outbox → cập nhật conversation + version bằng CAS.
    // Bất kỳ bước nào không khớp (modifiedCount !== 1) → huỷ cả transaction, trả 409.
    const usage = sumUsage(planned.probeUsage, extraUsage);
    try {
      await transaction(async (mongoSession) => {
        const existing = await OperationRecordModel.findOne({
          actorId,
          route: TURN_ROUTE,
          idempotencyKeyHash: keyHash,
        }).session(mongoSession);
        if (existing) throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');

        await new OperationRecordModel({
          actorId,
          route: TURN_ROUTE,
          action: 'ANSWER_TURN',
          targetId: sessionId,
          idempotencyKeyHash: keyHash,
          requestFingerprint: fingerprint,
          status: 'SUCCEEDED',
          aggregateVersion: expectedVersion + 1,
          responseRef: nextId ?? session._id,
          nextAttemptAt: now,
          expiresAt: new Date(now.getTime() + 7 * DAY_MS),
        }).save({ session: mongoSession });

        const answered = await InterviewQuestionModel.updateOne(
          { _id: input.questionId, sessionId, answeredAt: null },
          {
            $set: {
              candidateAnswer: skipped ? null : answerText,
              answerInputMode: skipped ? null : input.inputMode ?? 'TEXT',
              answerVersion: expectedVersion + 1,
              answeredAt: now,
              localCoverage: planned.answeredCoverage,
              ...(closing
                ? { interviewerReply: { en: closing.reply.en.slice(0, 1500), vi: closing.reply.vi.slice(0, 1500), source: closing.source } }
                : {}),
            },
          },
          { session: mongoSession }
        );
        if (answered.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }
        if (nextDoc) await InterviewQuestionModel.insertMany([nextDoc], { session: mongoSession });

        let evaluationFields: Record<string, unknown> = {};
        if (finishing) {
          const submissionVersion = (session.submissionVersion ?? 0) + 1;
          const { operationId } = await enqueueEvaluation(mongoSession, {
            sessionId,
            actorId,
            route: TURN_EVALUATE_ROUTE,
            keyHash,
            fingerprint: sha256(canonicalize({ action: 'SUBMIT_ANSWERS', targetId: sessionId, conversation: true, fingerprint })),
            aggregateVersion: expectedVersion + 1,
            submissionVersion,
            answers: gradedAnswers,
          });
          evaluationFields = {
            status: 'EVALUATING',
            activeOperationId: operationId,
            submissionVersion,
            failedStage: null,
            safeErrorCode: null,
          };
        }

        const transition = await InterviewSessionModel.updateOne(
          {
            _id: sessionId,
            userId: actorId,
            status: 'IN_PROGRESS',
            version: expectedVersion,
            'conversation.currentQuestionId': input.questionId,
          },
          {
            $set: { conversation: planned.state, ...evaluationFields },
            $inc: {
              version: 1,
              ...(usage
                ? {
                    'metadata.promptTokens': usage.promptTokenCount,
                    'metadata.candidatesTokens': usage.candidatesTokenCount,
                    'metadata.totalTokens': usage.totalTokenCount,
                  }
                : {}),
            },
          },
          { session: mongoSession }
        );
        if (transition.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }
        return true;
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const concurrent = await this.findReplay(actorId, keyHash, fingerprint);
        if (concurrent) return this.replayResponse(sessionId, concurrent);
      }
      throw error;
    }

    // Bước 5: trả kết quả lượt. Câu hỏi kế tiếp và bản tóm tắt KHÔNG chứa ý chính mong đợi (tránh lộ đáp án).
    return {
      action: planned.decision.action,
      replayed: false,
      status: finishing ? 'EVALUATING' : 'IN_PROGRESS',
      version: expectedVersion + 1,
      conversation: summarizeConversation(planned.state),
      nextQuestion: nextDoc ? toQuestionEntity({ ...nextDoc, createdAt: now, updatedAt: now }) : null,
      ...(closing ? { closingReply: { en: closing.reply.en, vi: closing.reply.vi } } : {}),
    };
  }

  // CLOSE-1: thong tin JD AI duoc phep dung khi tra loi cau hoi cuoi buoi. Phien JD+CV: ho so JD (qua FitAssessment) +
  // ban chup jdSnapshot; phien thu cong: TEN vi tri / cap do / cong nghe da chon (setupData luu id). Loi doc DB -> facts
  // co gi dung nay (AI noi khong co thong tin).
  private async closingFacts(session: any): Promise<ClosingFacts> {
    const setup = session.setupData ?? {};
    const snapshot = setup.jdSnapshot ?? null;
    const facts: ClosingFacts = {
      jobTitle: snapshot?.jobTitle ?? setup.targetJobTitle ?? null,
      seniority: snapshot?.seniority ?? null,
      requiredSkills: snapshot?.mustHaveSkills?.length ? snapshot.mustHaveSkills : [],
    };
    try {
      const isId = (value: unknown) => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
      const [role, level, techs] = await Promise.all([
        !facts.jobTitle && isId(setup.jobPosition) ? Role.findById(setup.jobPosition).select('name').lean() : null,
        !facts.seniority && isId(setup.level) ? Level.findById(setup.level).select('name').lean() : null,
        !facts.requiredSkills?.length && Array.isArray(setup.techStacks)
          ? Technology.find({ _id: { $in: setup.techStacks.filter(isId) } }).select('name').lean()
          : [],
      ]);
      if (role?.name) facts.jobTitle = role.name;
      if (level?.name) facts.seniority = level.name;
      if (techs?.length) facts.requiredSkills = techs.map((t: { name: string }) => t.name);
    } catch {
      // Thieu ten thi AI chi co it thong tin hon; khong chan luot cuoi.
    }
    if (!setup.fitAssessmentId || !mongoose.isObjectIdOrHexString(String(setup.fitAssessmentId))) return facts;
    try {
      const fit = await FitAssessment.findOne({ _id: setup.fitAssessmentId, userId: session.userId }).select('jobProfileId').lean();
      if (!fit?.jobProfileId) return facts;
      const jd = await JobRequirementProfile.findOne({ _id: fit.jobProfileId, userId: session.userId })
        .select('domain location employmentType responsibilities benefits')
        .lean();
      if (!jd) return facts;
      return {
        ...facts,
        domain: jd.domain ?? null,
        location: jd.location ?? null,
        employmentType: jd.employmentType ?? null,
        responsibilities: jd.responsibilities ?? [],
        benefits: jd.benefits ?? [],
      };
    } catch {
      return facts;
    }
  }

  // CLARIFY-1: ghi mot luot hoi lai trong transaction: OperationRecord CLARIFY_TURN (chong gui lap) -> them lan hoi lai
  // vao cau dang hoi (chi khi chua tra loi) -> CAS phien (version + 1, dem clarificationsUsed, cong token).
  private async clarify(params: {
    session: any;
    conversation: ConversationState;
    current: any;
    actorId: string;
    keyHash: string;
    fingerprint: string;
    expectedVersion: number;
    entry: IInterviewQuestionClarification;
    countsTowardLimit: boolean;
    usage: AiUsageMetadata | null;
  }): Promise<TurnResponse> {
    const { session, conversation, current, actorId, keyHash, fingerprint, expectedVersion, entry, usage } = params;
    const sessionId = String(session._id);
    const questionId = String(current._id);
    const now = entry.at;
    const state: ConversationState = {
      ...conversation,
      clarificationsUsed: (conversation.clarificationsUsed ?? 0) + (params.countsTowardLimit ? 1 : 0),
    };
    try {
      await transaction(async (mongoSession) => {
        const existing = await OperationRecordModel.findOne({ actorId, route: TURN_ROUTE, idempotencyKeyHash: keyHash }).session(
          mongoSession
        );
        if (existing) throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
        await new OperationRecordModel({
          actorId,
          route: TURN_ROUTE,
          action: 'CLARIFY_TURN',
          targetId: sessionId,
          idempotencyKeyHash: keyHash,
          requestFingerprint: fingerprint,
          status: 'SUCCEEDED',
          aggregateVersion: expectedVersion + 1,
          responseRef: current._id,
          nextAttemptAt: now,
          expiresAt: new Date(now.getTime() + 7 * DAY_MS),
        }).save({ session: mongoSession });

        const pushed = await InterviewQuestionModel.updateOne(
          { _id: questionId, sessionId, answeredAt: null },
          { $push: { clarifications: entry } },
          { session: mongoSession }
        );
        if (pushed.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }
        const transition = await InterviewSessionModel.updateOne(
          {
            _id: sessionId,
            userId: actorId,
            status: 'IN_PROGRESS',
            version: expectedVersion,
            'conversation.currentQuestionId': questionId,
          },
          {
            $set: { 'conversation.clarificationsUsed': state.clarificationsUsed },
            $inc: {
              version: 1,
              ...(usage
                ? {
                    'metadata.promptTokens': usage.promptTokenCount,
                    'metadata.candidatesTokens': usage.candidatesTokenCount,
                    'metadata.totalTokens': usage.totalTokenCount,
                  }
                : {}),
            },
          },
          { session: mongoSession }
        );
        if (transition.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }
        return true;
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const concurrent = await this.findReplay(actorId, keyHash, fingerprint);
        if (concurrent) return this.replayResponse(sessionId, concurrent);
      }
      throw error;
    }
    const updated = { ...current, clarifications: [...(current.clarifications ?? []), entry] };
    return {
      action: 'CLARIFY',
      replayed: false,
      status: 'IN_PROGRESS',
      version: expectedVersion + 1,
      conversation: summarizeConversation(state),
      nextQuestion: toQuestionEntity(updated),
      clarification: toClarificationViews([entry])[0],
    };
  }

  private async planNext(
    session: any,
    conversation: ConversationState,
    questions: any[],
    current: any,
    answerText: string,
    skipped: boolean
  ): Promise<PlannedNext> {
    const state: ConversationState = JSON.parse(JSON.stringify(conversation));
    const kind: 'MAIN' | 'FOLLOW_UP' | 'CLOSING' = current.kind ?? 'MAIN';
    const currentSkillIds: string[] = (current.skillIds ?? []).map((id: unknown) => String(id));

    // 1) Nhac ten ky nang (0 token) + danh gia cuc bo. F-03: chi DO o day, phan loai CONFIRMED/INFLATED/HIDDEN
    // lam SAU khi biet chat luong cau tra loi (buoc 1b).
    const cvSkillIds = Array.isArray(state.cvSkillIds) ? state.cvSkillIds : null;
    let detected: DemonstratedSkillSignal[] = [];
    let techMentions = 0;
    if (!skipped && kind !== 'CLOSING') {
      detected = await this.detectSkills([...new Set([...currentSkillIds, ...(cvSkillIds ?? [])])], answerText);
      techMentions = detected.reduce((sum, s) => sum + s.mentionCount, 0);
    }
    const assessment: AnswerAssessment =
      kind === 'CLOSING'
        ? { coverage: 0, quality: skipped ? 'SKIPPED' : 'OK', missingKeyPoints: [], misconceptionKeyPoints: [], empty: skipped, dontKnow: false, wordCount: 0 }
        : assessAnswer({
            answer: answerText,
            skipped,
            expectedKeyPoints: (current.expectedKeyPoints ?? []).map((kp: any) => ({
              label: kp.label,
              weight: kp.weight,
              aliases: kp.aliases ?? [],
              misconceptions: kp.misconceptions ?? [],
            })),
            techMentions,
            // H1: cau noi tiep dung chung y chinh voi cau chinh -> loai ca tu cua cau chinh lan cau noi tiep.
            questionText: [current.content?.en, current.content?.vi, ...(kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [])],
            phase: current.phase ?? null,
            questionType: current.type ?? null,
          });
    const answeredCoverage = kind === 'CLOSING' ? null : assessment.coverage;
    if (kind !== 'CLOSING') {
      // 1b) F-03: tra loi dat + nhac ky nang -> CONFIRMED (HIDDEN neu CV khong ghi); tra loi yeu -> ky nang cua cau
      // hoi INFLATED, ke ca khi co nhac ten; cau co phat bieu sai (F-03 phan 2) cung vay. Bang chung tot o cau
      // khac van giu (mergeSkillEvidence).
      mergeSkillEvidence(
        state.skillSignals,
        turnSkillEvidence({
          detected,
          questionSkillIds: currentSkillIds,
          cvSkillIds,
          quality: assessment.quality,
          misconceptionCount: assessment.misconceptionKeyPoints.length,
        })
      );
    }

    // 2) Quyet dinh hanh dong.
    const mainQuestion = kind === 'FOLLOW_UP' ? questions.find((q) => String(q._id) === String(current.parentQuestionId)) : current;
    const remainingMainSlots = state.plan.filter((s) => !s.questionId).length;
    const mainAlreadyFollowedUp = kind === 'MAIN' && questions.some((q) => String(q.parentQuestionId ?? '') === String(current._id));
    // F-06: kiem AI san sang cho moi cau chinh vung xam con co the hoi noi tiep (truoc day chi khi kho khong co cau noi
    // tiep, nen voi kho C2 AI probe khong bao gio chay). TurnDecider quyet dinh co dung AI hay cau kho.
    const needsAiCheck =
      kind === 'MAIN' &&
      isGreyZone(assessment) &&
      !mainAlreadyFollowedUp &&
      state.followUpsUsed < MAX_FOLLOW_UPS &&
      state.aiProbesUsed < MAX_AI_PROBES;
    const aiAvailable = needsAiCheck && !!this.aiProvider.extractDocument ? await this.aiAvailability.isAvailable(PROBE_OPERATION) : false;
    // F-06: id y chinh con thieu, nang nhat truoc, de chon cau noi tiep nham dung y do.
    const missingLabels = new Set(assessment.missingKeyPoints);
    const missingKeyPointIds = (current.expectedKeyPoints ?? [])
      .filter((kp: any) => missingLabels.has(kp.label?.en))
      .sort((a: any, b: any) => (b.weight ?? 0) - (a.weight ?? 0))
      .map((kp: any) => String(kp.id));
    const decision = decideTurn({
      currentKind: kind,
      assessment,
      mainAlreadyFollowedUp,
      followUpsUsed: state.followUpsUsed,
      aiProbesUsed: state.aiProbesUsed,
      bankFollowUps: current.followUps ?? [],
      aiAvailable,
      remainingMainSlots,
      missingKeyPointIds,
      aiPriority: isAiProbePriority(current.phase ?? null, current.type ?? null),
    });

    // Chu de chinh hoan tat (khong hoi noi tiep nua) -> ghi do phu cua chu de.
    // F-07 (03/12/2026): chu de mo dau (gioi thieu ban than) khong tinh vao doi do kho: no do cach ke chuyen, khong do
    // kien thuc; truoc day nguoi gioi viet "do an / em phu trach" bi keo do kho xuong ngay tu dau.
    const openingTopic = mainQuestion?.phase === 'OPENING' || mainQuestion?.type === 'DISCOVERY';
    if (decision.action !== 'FOLLOW_UP' && kind !== 'CLOSING' && !openingTopic) {
      const topicCoverage =
        kind === 'FOLLOW_UP' && mainQuestion?.localCoverage != null
          ? Math.max(mainQuestion.localCoverage, assessment.coverage)
          : assessment.coverage;
      state.coverageHistory.push(Math.round(topicCoverage * 100) / 100);
    }

    const seed = questions.length;
    const base: Omit<PlannedNext, 'decision'> = {
      nextQuestion: null,
      nextKind: null,
      parentQuestionId: null,
      lead: null,
      followUps: [],
      state,
      probeUsage: null,
      answeredCoverage,
    };

    switch (decision.action) {
      case 'FINISH': {
        state.stage = 'DONE';
        state.currentQuestionId = null;
        return { ...base, decision };
      }
      case 'FOLLOW_UP': {
        const followUp = await this.buildFollowUp(session, current, assessment, answerText, decision, state, seed);
        state.followUpsUsed += 1;
        return {
          ...base,
          decision,
          nextQuestion: followUp.question,
          nextKind: 'FOLLOW_UP',
          parentQuestionId: String(current._id),
          lead: followUpLead(followUp.source, decision.intent, seed),
          probeUsage: followUp.usage,
        };
      }
      case 'NEXT': {
        const delta = this.replan(state);
        const quality = this.topicQuality(state, assessment);
        const next = await this.resolveNextMain(session, state, questions);
        if (next) {
          state.mainAsked += 1;
          next.slot.questionId = '__PENDING__';
          return {
            ...base,
            decision,
            nextQuestion: next.question,
            nextKind: 'MAIN',
            lead: transitionLead({
              previousQuality: quality,
              nextPhase: next.question.phase ?? next.slot.phase,
              difficultyDelta: realDifficultyChange(delta, mainQuestion?.difficulty, next.question.difficulty),
              seed,
            }),
            followUps: next.followUps,
          };
        }
        // Kho can het cau cho cac o con lai -> chuyen sang cau ket.
        return this.closing(base, state, quality, seed);
      }
      case 'CLOSING':
      default:
        return this.closing(base, state, this.topicQuality(state, assessment), seed);
    }
  }

  private closing(base: Omit<PlannedNext, 'decision'>, state: ConversationState, quality: AnswerQuality, seed: number): PlannedNext {
    state.stage = 'CLOSING';
    const question = this.questionBuilder.buildPhaseFallback({
      phase: 'CLOSING',
      order: 0,
      difficulty: 1,
      source: 'GENERIC',
      jobTitle: null,
      focus: null,
      contextLabel: { en: 'Your questions', vi: 'Câu hỏi của bạn' },
    });
    return {
      ...base,
      decision: { action: 'CLOSING' },
      nextQuestion: question,
      nextKind: 'CLOSING',
      lead: transitionLead({ previousQuality: quality, nextPhase: 'CLOSING', difficultyDelta: 0, seed }),
    };
  }

  private topicQuality(state: ConversationState, assessment: AnswerAssessment): AnswerQuality {
    if (assessment.quality === 'SKIPPED') return 'SKIPPED';
    const last = state.coverageHistory[state.coverageHistory.length - 1];
    if (last === undefined) return assessment.quality;
    return last >= 0.65 ? 'STRONG' : last < 0.2 || assessment.dontKnow ? 'WEAK' : 'OK';
  }

  // AdaptivePlanner.replan: tang/giam do kho cac o con lai theo do phu 2 chu de gan nhat (toi da 2 lan/phien).
  private replan(state: ConversationState): number {
    const remaining = state.plan.filter((s) => !s.questionId);
    if (remaining.length === 0) return 0;
    const recent = recentScoreFor(state.coverageHistory);
    const sessionPlan = {
      locked: [],
      remainingSlots: remaining.map((s) => ({ index: s.index, targetDifficulty: clampDifficulty(s.targetDifficulty + state.difficultyShift) })),
      candidatePool: [],
      replanCount: state.replanCount,
    };
    const replanned = this.adaptivePlanner.replan(sessionPlan, recent);
    const before = sessionPlan.remainingSlots[0].targetDifficulty;
    const after = replanned.remainingSlots.find((s) => s.index === sessionPlan.remainingSlots[0].index)?.targetDifficulty ?? before;
    const delta = after - before;
    // Chi tinh mot lan replan khi thuc su doi do kho (khong lang phi luot replan).
    if (delta === 0) return 0;
    state.replanCount = replanned.replanCount;
    state.difficultyShift = clamp(state.difficultyShift + delta, -MAX_DIFFICULTY_SHIFT, MAX_DIFFICULTY_SHIFT);
    return delta;
  }

  private async resolveNextMain(
    session: any,
    state: ConversationState,
    questions: any[]
  ): Promise<{ slot: ConversationSlotState; question: SelectedQuestion; followUps: IInterviewQuestionFollowUp[] } | null> {
    const used = new Set(state.usedBankItemIds);
    const askedSkillIds = questions.flatMap((q) => (q.skillIds ?? []).map((id: unknown) => String(id)));
    for (const slot of [...state.plan].sort((a, b) => a.index - b.index)) {
      if (slot.questionId) continue;
      const difficulty = clampDifficulty(slot.targetDifficulty + state.difficultyShift);
      const draft = slot.draft ? questionFromDraft(slot.draft) : null;
      let question: SelectedQuestion | null = null;
      if (slot.fill === 'BANK') {
        question = await this.selectionService
          .pickAdaptiveBankQuestion({
            setupData: session.setupData,
            userId: String(session.userId ?? ''),
            sessionId: String(session._id),
            slot: {
              index: slot.index,
              phase: (slot.phase as InterviewPhase | null) ?? null,
              targetSource: (slot.targetSource as QuestionSource | null) ?? null,
              targetDifficulty: difficulty,
              preferredTypes: (slot.preferredTypes ?? []) as QuestionBankItemType[],
            },
            excludeBankItemIds: [...used],
            askedSkillIds,
            skillSignals: state.skillSignals,
          })
          .catch(() => null);
      }
      if (!question && draft && (!draft.bankItemId || !used.has(draft.bankItemId))) question = draft;
      if (!question) {
        // Khong con cau phu hop cho o nay: bo qua o, thu o tiep theo.
        slot.questionId = 'SKIPPED';
        continue;
      }
      if (question.bankItemId) state.usedBankItemIds.push(question.bankItemId);
      const followUps = question.bankItemId
        ? (await this.selectionService.loadBankFollowUps([question.bankItemId])).get(question.bankItemId) ?? []
        : [];
      return { slot, question, followUps };
    }
    return null;
  }

  private async buildFollowUp(
    session: any,
    current: any,
    assessment: AnswerAssessment,
    answerText: string,
    decision: Extract<TurnDecision, { action: 'FOLLOW_UP' }>,
    state: ConversationState,
    seed: number
  ): Promise<{ question: SelectedQuestion; usage: AiUsageMetadata | null; source: FollowUpSource }> {
    let content: Line | null = null;
    let usage: AiUsageMetadata | null = null;
    // Nguon THAT cua cau noi tiep (de loi dan dung su that, F-06).
    let source: FollowUpSource = 'TEMPLATE';
    if (decision.source === 'BANK' && decision.bankFollowUp) {
      content = decision.bankFollowUp.text;
      source = 'BANK';
    } else if (decision.source === 'AI') {
      state.aiProbesUsed += 1;
      const probeStartedAt = Date.now();
      try {
        const language = session.setupData?.language === 'EN' ? 'EN' : 'VI';
        const result = await withTimeout(
          probeQuestionSafely(this.aiProvider, {
            question: language === 'EN' ? current.content.en : current.content.vi,
            answer: answerText,
            missingKeyPoints: assessment.missingKeyPoints,
            phase: current.phase ?? null,
            language,
          }),
          PROBE_TIMEOUT_MS
        );
        content = result.data.content;
        usage = result.audit;
        source = 'AI';
        await this.aiAvailability.recordSuccess(PROBE_OPERATION);
      } catch (error) {
        // PROBE-1: truoc day nuot loi im lang -> khong biet vi sao toan dung cau mau. Ghi MA ly do, khong ghi noi dung.
        logger.warn('ai.probe_failed', {
          reasonCode: probeFailureReason(error),
          durationMs: Date.now() - probeStartedAt,
          resourceType: 'interview',
          resourceId: String(session._id),
          promptVersion: INTERVIEW_PROBE_PROMPT_VERSION,
        });
        await this.aiAvailability.recordFailure(PROBE_OPERATION).catch(() => undefined);
      }
      // F-06: AI loi / qua gio -> cau kho nham y con thieu (neu co) truoc cau mau.
      if (!content && decision.bankFollowUp) {
        content = decision.bankFollowUp.text;
        source = 'BANK';
      }
    }
    if (!content) {
      content = fallbackFollowUp(current.phase ?? null, seed);
      source = 'TEMPLATE';
    }

    // Y chinh mong doi cua cau noi tiep (de AnswerAssessor do cau tra loi tiep theo), F-06:
    // - hoi lai y thieu (GAP, moi nguon) -> MOI y con thieu, nhu truoc. Khong thu hep ve mot y targetKeyPointId: thu
    //   o probe persona, liet ke 2 alias cua mot y la du 0,9 -> STRONG -> duoc NANG do kho (lo hong nhoi tu khoa F-01).
    // - dao sau (DEEPEN) -> khong y nao (do do cu the); do phu chu de lay max voi cau chinh nen khong bi keo xuong.
    const missing = new Set(assessment.missingKeyPoints);
    const expectedKeyPoints = (current.expectedKeyPoints ?? [])
      .filter((kp: any) => decision.intent !== 'DEEPEN' && missing.has(kp.label.en))
      .map((kp: any) => ({
        id: `${kp.id}-fu`,
        label: kp.label,
        weight: kp.weight,
        required: false,
        aliases: kp.aliases ?? [],
        misconceptions: kp.misconceptions ?? [],
        skillId: kp.skillId ? String(kp.skillId) : null,
      }));
    const totalWeight = expectedKeyPoints.reduce((sum: number, kp: { weight: number }) => sum + kp.weight, 0);
    return {
      question: {
        bankItemId: null,
        order: 0,
        content,
        difficulty: current.difficulty ?? 3,
        type: current.type ?? 'PRACTICAL',
        skillIds: (current.skillIds ?? []).map((id: unknown) => String(id)),
        expectedKeyPoints: expectedKeyPoints.map((kp: any) => ({
          ...kp,
          weight: totalWeight > 0 ? Math.round((kp.weight / totalWeight) * 1000) / 1000 : kp.weight,
        })),
        provenance: {
          source: current.provenance?.source ?? 'GENERIC',
          requirementId: current.provenance?.requirementId ?? undefined,
          cvProjectIndex: current.provenance?.cvProjectIndex ?? undefined,
          contextLabel: current.provenance?.contextLabel ?? undefined,
        },
        phase: current.phase ?? undefined,
      },
      usage,
      source,
    };
  }

  private async detectSkills(skillIds: string[], answer: string) {
    try {
      return await this.skillDetector.detect(skillIds, answer);
    } catch {
      return [];
    }
  }

  private async findReplay(actorId: string, keyHash: string, fingerprint: string) {
    const existing = await OperationRecordModel.findOne({ actorId, route: TURN_ROUTE, idempotencyKeyHash: keyHash }).lean();
    if (!existing) return null;
    if (existing.requestFingerprint !== fingerprint) {
      throw new AppError('Idempotency-Key đã được dùng cho một yêu cầu khác', 409, 'IDEMPOTENCY_CONFLICT');
    }
    return existing;
  }

  // Gui lap cung Idempotency-Key: tra lai ket qua theo trang thai hien tai (khong xu ly lai).
  private async replayResponse(
    sessionId: string,
    operation: { responseRef?: unknown; aggregateVersion: number; action?: string }
  ): Promise<TurnResponse> {
    const session = await InterviewSessionModel.findById(sessionId).lean();
    if (!session) throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
    const ref = operation.responseRef ? String(operation.responseRef) : null;
    const next = ref && ref !== sessionId ? await InterviewQuestionModel.findOne({ _id: ref, sessionId }).lean() : null;
    // CLARIFY-1: luot hoi lai -> tra lai cau dang hoi kem lan lam ro cuoi cung.
    if (operation.action === 'CLARIFY_TURN' && next) {
      const views = toClarificationViews(next.clarifications);
      return {
        action: 'CLARIFY',
        replayed: true,
        status: session.status,
        version: session.version,
        conversation: summarizeConversation(session.conversation ?? null),
        nextQuestion: toQuestionEntity(next),
        clarification: views[views.length - 1] ?? null,
      };
    }
    const action: TurnAction = !next ? 'FINISH' : next.kind === 'FOLLOW_UP' ? 'FOLLOW_UP' : next.kind === 'CLOSING' ? 'CLOSING' : 'NEXT';
    return {
      action,
      replayed: true,
      status: session.status,
      version: session.version,
      conversation: summarizeConversation(session.conversation ?? null),
      nextQuestion: next ? toQuestionEntity(next) : null,
    };
  }
}

// Cong token cua AI probe va AI lam ro (CLARIFY-1: AI xac nhan la cau tra loi thi luot van tinh token da dung).
function sumUsage(a: AiUsageMetadata | null, b: AiUsageMetadata | null): AiUsageMetadata | null {
  if (!a) return b;
  if (!b) return a;
  return {
    promptTokenCount: a.promptTokenCount + b.promptTokenCount,
    candidatesTokenCount: a.candidatesTokenCount + b.candidatesTokenCount,
    totalTokenCount: a.totalTokenCount + b.totalTokenCount,
  };
}

// F-07 (03/12/2026): chi noi "nang / ha do kho" khi planner vua doi do kho (delta) VA cau ke tiep thuc su kho hon / de
// hon cau chinh truoc theo cung chieu. Truoc day loi dan noi "nang do kho" khi do lech chi quay tu -1 ve 0.
export function realDifficultyChange(
  delta: number,
  previousDifficulty: number | null | undefined,
  nextDifficulty: number | null | undefined
): number {
  if (delta === 0 || previousDifficulty == null || nextDifficulty == null) return 0;
  const actual = nextDifficulty - previousDifficulty;
  return Math.sign(actual) === Math.sign(delta) ? Math.sign(actual) : 0;
}
