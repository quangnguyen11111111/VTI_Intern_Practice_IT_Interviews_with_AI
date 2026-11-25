// Tác dụng: `answerTurn`: nhận một câu trả lời, AnswerAssessor (0 token) → TurnDecider → câu tiếp theo
//   (bank follow-up / AI probe ≤ 2 / chủ đề kế tiếp / câu kết); lượt cuối gọi `enqueueEvaluation` để
//   chấm qua outbox.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts answerTurn (POST /interviews/:id/turns).
 * answerTurn đi qua 5 bước (đánh số trong thân hàm): chống gửi lặp → kiểm tra trạng thái → planNext (quyết định lượt,
 * ngoài transaction vì có thể gọi AI) → một transaction ghi mọi thay đổi → trả câu hỏi kế tiếp.
 * planNext: DemonstratedSkillDetector → AnswerAssessor.assessAnswer (độ phủ, 0 token) → TurnDecider.decideTurn
 *   → FOLLOW_UP: buildFollowUp (ngân hàng → AI probe ≤ 2/phiên → câu mẫu)
 *   → NEXT: replan (AdaptivePlanner đổi độ khó) + resolveNextMain (chọn câu cho ô kế tiếp)
 *   → CLOSING: câu kết (không chấm)   → FINISH: lượt cuối, enqueueEvaluation đưa lệnh chấm vào Outbox.
 * → Đọc tiếp: AnswerAssessor.ts, TurnDecider.ts, selection/AdaptivePlanner.ts. Mục 3.8 trong tài liệu.
 */
import mongoose from 'mongoose';
import { inject, injectable } from 'tsyringe';
import { AppError } from '../../utils/AppError';
import { IAiProvider, AiUsageMetadata } from '../../domain/interview/types';
import { ConversationSlotState, ConversationState, ConversationSummary } from '../../domain/interview/conversation';
import { MAX_AI_PROBES } from '../../domain/interview/constants';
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
import { DemonstratedSkillDetector } from '../discovery/DemonstratedSkillDetector';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { probeQuestionSafely } from '../ai/interview-probe-prompt';
import {
  canonicalize,
  enqueueEvaluation,
  isDuplicateKeyError,
  sha256,
  transaction,
} from '../interview/InterviewWorkflowService';
import { assessAnswer, AnswerAssessment } from './AnswerAssessor';
import { decideTurn, isGreyZone, recentScoreFor, TurnDecision } from './TurnDecider';
import { AnswerQuality, fallbackFollowUp, followUpLead, Line, transitionLead } from './interviewer-lines';
import { questionFromDraft, toQuestionDoc } from './conversation-builder';
import { summarizeConversation } from './conversation-summary';

const TURN_ROUTE = '/api/v1/interviews/:id/turns';
// Luot cuoi tao them mot OperationRecord SUBMIT_ANSWERS (cham diem qua outbox) — route rieng de
// khong dung chung khoa idempotency voi luot.
const TURN_EVALUATE_ROUTE = '/api/v1/interviews/:id/turns#evaluate';
const PROBE_OPERATION = 'AI_PROBE';
const PROBE_TIMEOUT_MS = 6000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DIFFICULTY_SHIFT = 2;

export interface TurnInput {
  questionId: string;
  candidateAnswer?: string;
  skipped?: boolean;
  // P4-21: cach nhap cau tra loi; chi luu de thong ke.
  inputMode?: 'TEXT' | 'VOICE' | 'MIXED';
}

export type TurnAction = TurnDecision['action'];

export interface TurnResponse {
  action: TurnAction;
  replayed: boolean;
  status: string;
  version: number;
  conversation: ConversationSummary | null;
  // Cau hoi tiep theo (null khi FINISH): khong kem expectedKeyPoints/followUps.
  nextQuestion: InterviewQuestionEntity | null;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const clampDifficulty = (value: number) => clamp(Math.round(value), 1, 5);

// H1: noi dung cau chinh cua mot cau noi tiep (en, vi), de AnswerAssessor khong tinh tu ma nguoi hoi da noi ra.
function parentTextOf(questions: any[], followUp: any): Array<string | undefined> {
  const parent = questions.find((q) => String(q._id) === String(followUp.parentQuestionId));
  return parent ? [parent.content?.en, parent.content?.vi] : [];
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
    const usage = planned.probeUsage;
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

    // 1) Tin hieu ky nang (0 token) + danh gia cuc bo.
    let techMentions = 0;
    if (!skipped && kind !== 'CLOSING') {
      const signals = await this.detectSkills(currentSkillIds, answerText);
      techMentions = signals.filter((s) => s.disposition !== 'INFLATED').reduce((sum, s) => sum + s.mentionCount, 0);
      this.mergeSignals(state, signals, false);
    }
    const assessment: AnswerAssessment =
      kind === 'CLOSING'
        ? { coverage: 0, quality: skipped ? 'SKIPPED' : 'OK', missingKeyPoints: [], empty: skipped, dontKnow: false, wordCount: 0 }
        : assessAnswer({
            answer: answerText,
            skipped,
            expectedKeyPoints: (current.expectedKeyPoints ?? []).map((kp: any) => ({
              label: kp.label,
              weight: kp.weight,
              aliases: kp.aliases ?? [],
            })),
            techMentions,
            // H1: cau noi tiep dung chung y chinh voi cau chinh -> loai ca tu cua cau chinh lan cau noi tiep.
            questionText: [current.content?.en, current.content?.vi, ...(kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [])],
            phase: current.phase ?? null,
            questionType: current.type ?? null,
          });
    const answeredCoverage = kind === 'CLOSING' ? null : assessment.coverage;
    if (kind !== 'CLOSING' && (assessment.quality === 'WEAK' || assessment.quality === 'SKIPPED')) {
      // Ky nang cua cau hoi khong duoc the hien -> tin hieu "khai chua dung" (tru khi da xac nhan truoc do).
      this.mergeSignals(
        state,
        currentSkillIds.map((skillId) => ({ skillId, disposition: 'INFLATED' as const, mentionCount: 0, signal: 0 })),
        true
      );
    }

    // 2) Quyet dinh hanh dong.
    const mainQuestion = kind === 'FOLLOW_UP' ? questions.find((q) => String(q._id) === String(current.parentQuestionId)) : current;
    const remainingMainSlots = state.plan.filter((s) => !s.questionId).length;
    const needsAiCheck =
      kind === 'MAIN' && isGreyZone(assessment) && (current.followUps ?? []).length === 0 && state.aiProbesUsed < MAX_AI_PROBES;
    const aiAvailable = needsAiCheck && !!this.aiProvider.extractDocument ? await this.aiAvailability.isAvailable(PROBE_OPERATION) : false;
    const decision = decideTurn({
      currentKind: kind,
      assessment,
      mainAlreadyFollowedUp: kind === 'MAIN' && questions.some((q) => String(q.parentQuestionId ?? '') === String(current._id)),
      followUpsUsed: state.followUpsUsed,
      aiProbesUsed: state.aiProbesUsed,
      bankFollowUps: current.followUps ?? [],
      aiAvailable,
      remainingMainSlots,
    });

    // Chu de chinh hoan tat (khong hoi noi tiep nua) -> ghi do phu cua chu de.
    if (decision.action !== 'FOLLOW_UP' && kind !== 'CLOSING') {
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
          lead: followUpLead(seed),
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
            lead: transitionLead({ previousQuality: quality, nextPhase: next.question.phase ?? next.slot.phase, difficultyDelta: delta, seed }),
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
  ): Promise<{ question: SelectedQuestion; usage: AiUsageMetadata | null }> {
    let content: Line | null = null;
    let usage: AiUsageMetadata | null = null;
    if (decision.source === 'BANK' && decision.bankFollowUp) {
      content = decision.bankFollowUp.text;
    } else if (decision.source === 'AI') {
      state.aiProbesUsed += 1;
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
        await this.aiAvailability.recordSuccess(PROBE_OPERATION);
      } catch {
        await this.aiAvailability.recordFailure(PROBE_OPERATION).catch(() => undefined);
      }
    }
    if (!content) content = fallbackFollowUp(current.phase ?? null, seed);

    const missing = new Set(assessment.missingKeyPoints);
    const expectedKeyPoints = (current.expectedKeyPoints ?? [])
      .filter((kp: any) => missing.has(kp.label.en))
      .map((kp: any) => ({
        id: `${kp.id}-fu`,
        label: kp.label,
        weight: kp.weight,
        required: false,
        aliases: kp.aliases ?? [],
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
    };
  }

  private async detectSkills(skillIds: string[], answer: string) {
    try {
      return await this.skillDetector.detect(skillIds, answer);
    } catch {
      return [];
    }
  }

  // Gop tin hieu ky nang: CONFIRMED lay tin hieu lon nhat; INFLATED chi ghi khi chua tung CONFIRMED.
  private mergeSignals(
    state: ConversationState,
    signals: { skillId: string; disposition: string; signal?: number; mentionCount?: number }[],
    allowInflated: boolean
  ): void {
    for (const signal of signals) {
      const existing = state.skillSignals.find((s) => s.skillId === signal.skillId);
      if (signal.disposition === 'CONFIRMED' || signal.disposition === 'HIDDEN') {
        const value = Math.min(1, signal.signal ?? 0);
        if (!existing) state.skillSignals.push({ skillId: signal.skillId, disposition: 'CONFIRMED', signal: value });
        else {
          existing.disposition = 'CONFIRMED';
          existing.signal = Math.max(existing.signal, value);
        }
      } else if (signal.disposition === 'INFLATED' && allowInflated && !existing) {
        state.skillSignals.push({ skillId: signal.skillId, disposition: 'INFLATED', signal: 0 });
      }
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
  private async replayResponse(sessionId: string, operation: { responseRef?: unknown; aggregateVersion: number }): Promise<TurnResponse> {
    const session = await InterviewSessionModel.findById(sessionId).lean();
    if (!session) throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
    const ref = operation.responseRef ? String(operation.responseRef) : null;
    const next = ref && ref !== sessionId ? await InterviewQuestionModel.findOne({ _id: ref, sessionId }).lean() : null;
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
