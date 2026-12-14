// Tác dụng: `answerTurn`: điều phối một lượt hội thoại qua 5 bước: chống gửi lặp → kiểm tra trạng thái → (hỏi lại /
//   lạc đề / câu kết) → TurnPlanner quyết định câu tiếp theo → turn-store ghi trong một transaction (lượt cuối đưa lệnh
//   chấm vào Outbox) → trả câu hỏi kế tiếp.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.8)
 * ← Được gọi từ: interview.controller.ts answerTurn (POST /interviews/:id/turns).
 * SPLIT-1 (14/12/2026): file này chỉ còn phần điều phối; từng bước nằm ở file riêng:
 *   Bước 1 chống gửi lặp     → turn-store.ts findReplay / replayResponse
 *   Bước 2 kiểm tra trạng thái → ngay trong answerTurn
 *   Bước 2b hỏi lại / lạc đề / câu kết (CLARIFY-1, REDIRECT-1, CLOSE-1) → pre-answer-checks.ts runPreAnswerChecks
 *           (hỏi lại / lạc đề → turn-store.recordClarification, trả action CLARIFY, câu đang hỏi giữ nguyên)
 *   Bước 3 quyết định lượt   → TurnPlanner.ts planNext (ngoài transaction vì có thể gọi AI)
 *   Bước 4 ghi DB            → turn-store.ts commitTurn (một transaction; lượt cuối gọi enqueueEvaluation)
 *   Bước 5 trả kết quả       → ngay trong answerTurn
 * Hàm thuần dùng chung: turn-helpers.ts; kiểu dữ liệu: turn-types.ts.
 */
import mongoose from 'mongoose';
import { inject, injectable } from 'tsyringe';
import { AppError } from '../../utils/AppError';
import { IAiProvider } from '../../domain/interview/types';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { SubmissionAnswerState } from '../../models/interview-submission.model';
import { QuestionSelectionService } from '../selection/QuestionSelectionService';
import { CvGroundedQuestionBuilder } from '../selection/CvGroundedQuestionBuilder';
import { AdaptivePlanner } from '../selection/AdaptivePlanner';
import { DemonstratedSkillDetector } from '../discovery/DemonstratedSkillDetector';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { canonicalize, sha256 } from '../interview/InterviewWorkflowService';
import { toQuestionDoc } from './conversation-builder';
import { summarizeConversation } from './conversation-summary';
import { runPreAnswerChecks } from './pre-answer-checks';
import { TurnPlanner } from './TurnPlanner';
import { commitTurn, findReplay, recordClarification, replayResponse } from './turn-store';
import { sumUsage, toQuestionEntity } from './turn-helpers';
import { TurnInput, TurnResponse } from './turn-types';

// Giu duong import cu cho controller / test: `import { ... } from './ConversationService'`.
export type { TurnInput, TurnAction, TurnResponse } from './turn-types';
export { probeFailureReason, toQuestionEntity } from './turn-helpers';
export { realDifficultyChange } from './TurnPlanner';

// Phong van hoi thoai theo luot (P4-2/P4-3): nhan MOT cau tra loi, danh gia cuc bo 0 token, quyet dinh
// hoi noi tiep / chuyen chu de / cau ket / ket thuc, va tra ngay cau hoi tiep theo.
@injectable()
export class ConversationService {
  private readonly planner: TurnPlanner;

  constructor(
    @inject(QuestionSelectionService) selectionService: QuestionSelectionService,
    @inject(CvGroundedQuestionBuilder) questionBuilder: CvGroundedQuestionBuilder,
    @inject(DemonstratedSkillDetector) skillDetector: DemonstratedSkillDetector,
    @inject(AdaptivePlanner) adaptivePlanner: AdaptivePlanner,
    @inject(AiAvailabilityService) private readonly aiAvailability: AiAvailabilityService,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider
  ) {
    this.planner = new TurnPlanner(selectionService, questionBuilder, skillDetector, adaptivePlanner, aiAvailability, aiProvider);
  }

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

    const replay = await findReplay(actorId, keyHash, fingerprint);
    if (replay) return replayResponse(sessionId, replay);

    // Bước 2: kiểm tra trạng thái. Phải đúng chủ phiên, phiên hội thoại, IN_PROGRESS, version khớp và đang hỏi đúng câu
    // này; lệch bất kỳ điều gì (tab khác đã trả lời, gửi câu cũ) → 409 STATE_CONFLICT để client tải lại phiên.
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

    // Bước 2b: hỏi lại / lạc đề → trả lời ngay, câu đang hỏi giữ nguyên; câu kết → chuẩn bị lời chào kết.
    const checked = await runPreAnswerChecks(
      { aiProvider: this.aiProvider, aiAvailability: this.aiAvailability },
      { session, conversation, questions, current, answerText, skipped, input }
    );
    if (checked.kind === 'CLARIFY') {
      return recordClarification({
        session,
        conversation,
        current,
        actorId,
        keyHash,
        fingerprint,
        expectedVersion,
        entry: checked.entry,
        countsTowardLimit: checked.countsTowardLimit,
        usage: checked.usage,
      });
    }
    const { closing } = checked;

    // Bước 3: quyết định lượt tiếp theo (chấm độ phủ, chọn FOLLOW_UP/NEXT/CLOSING/FINISH, dựng câu hỏi kế tiếp).
    // Làm NGOÀI transaction vì có thể gọi AI (probe, tối đa 12 s): không giữ transaction mở trong lúc chờ.
    const planned = await this.planner.planNext(session, conversation, questions, current, answerText, skipped);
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

    // Bước 4: ghi mọi thay đổi trong một transaction (chi tiết ở turn-store.commitTurn).
    const concurrent = await commitTurn({
      session,
      sessionId,
      actorId,
      questionId: input.questionId,
      keyHash,
      fingerprint,
      expectedVersion,
      now,
      skipped,
      answerText,
      inputMode: input.inputMode ?? 'TEXT',
      answeredCoverage: planned.answeredCoverage,
      interviewerReply: closing
        ? { en: closing.reply.en.slice(0, 1500), vi: closing.reply.vi.slice(0, 1500), source: closing.source }
        : null,
      nextId,
      nextDoc,
      state: planned.state,
      finishing,
      gradedAnswers,
      usage: sumUsage(planned.probeUsage, checked.extraUsage),
    });
    if (concurrent) return concurrent;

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
}
