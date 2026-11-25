// Tác dụng: Bỏ dở / kết thúc sớm phiên phỏng vấn (M2): người dùng bấm "Bỏ phiên" → ABANDONED; phiên hội thoại đã
//   trả lời ≥ 2 câu chính có thể "Kết thúc sớm" và chấm phần đã trả lời; job quét phiên quá lâu không hoạt động → ABANDONED.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts abandonSession (POST /interviews/:id/abandon)
 *   và domain/jobs/handlers/InterviewInactivityJobHandler.ts (expireInactive, mỗi giờ).
 * abandon(id, actor, Idempotency-Key, expectedVersion, evaluateAnswered):
 *   1. Cùng khoá + cùng nội dung đã xử lý → trả lại kết quả cũ (chống bấm 2 lần / mất mạng gửi lại).
 *   2. Chỉ PENDING / IN_PROGRESS mới bỏ được. GENERATING / EVALUATING → 409 INTERVIEW_NOT_ABANDONABLE (worker đang
 *      chạy, bỏ giữa chừng sẽ để lại lệnh Outbox mồ côi); COMPLETED / FAILED / ABANDONED → 409 cùng mã.
 *   3. evaluateAnswered = true: phải là phiên hội thoại, đã trả lời ≥ MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION câu chính
 *      → enqueueEvaluation với các câu ĐÃ trả lời (bỏ câu đang hỏi dở) → CAS IN_PROGRESS → EVALUATING, endedEarly = true.
 *      Không đủ → 409 EARLY_EVALUATION_NOT_ALLOWED.
 *   4. Ngược lại: CAS {status, version} → ABANDONED + mốc retention như phiên kết thúc (30 ngày nội dung, 365 ngày bản ghi).
 * Quota: lượt phỏng vấn ngày đã trừ lúc sinh câu hỏi KHÔNG được hoàn (AI đã chạy thật). Phiên PENDING chưa trừ gì.
 * expireInactive: phiên PENDING / IN_PROGRESS có updatedAt cũ hơn INTERVIEW_INACTIVITY_HOURS → ABANDONED (INACTIVE).
 *   Mỗi phiên một CAS riêng theo version: người dùng trả lời đúng lúc job chạy thì CAS trượt, phiên giữ nguyên.
 * → Đọc tiếp: InterviewWorkflowService.ts (enqueueEvaluation, transaction), InterviewOperationProcessor.ts (chấm điểm).
 */
import mongoose from 'mongoose';
import { injectable } from 'tsyringe';
import { MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION } from '../../domain/interview/constants';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { OperationRecordModel } from '../../models/operation-record.model';
import { SubmissionAnswerState } from '../../models/interview-submission.model';
import { AppError } from '../../utils/AppError';
import { canonicalize, enqueueEvaluation, isDuplicateKeyError, sha256, transaction } from './InterviewWorkflowService';

export const ABANDON_ROUTE = '/api/v1/interviews/:id/abandon';
const DAY_MS = 24 * 60 * 60 * 1000;
const ABANDONABLE_STATUSES = ['PENDING', 'IN_PROGRESS'] as const;
// So phien toi da dong trong mot lan quet (job chay moi gio; con du se dong o lan sau).
export const INACTIVITY_SWEEP_LIMIT = 200;

export interface AbandonResult {
  status: 'ABANDONED' | 'EVALUATING';
  version: number;
  endedEarly: boolean;
  // Chi co khi evaluateAnswered: lenh cham diem dang cho worker.
  operationId?: string;
  replayed: boolean;
}

// Mốc retention của phiên kết thúc (giống COMPLETED / FAILED): xoá nội dung sau 30 ngày, xoá bản ghi sau 365 ngày.
const terminalFields = (now: Date, reason: 'USER' | 'INACTIVE') => ({
  status: 'ABANDONED',
  abandonedAt: now,
  abandonReason: reason,
  activeOperationId: null,
  terminalAt: now,
  contentPurgeAt: new Date(now.getTime() + 30 * DAY_MS),
  recordPurgeAt: new Date(now.getTime() + 365 * DAY_MS),
});

@injectable()
export class InterviewAbandonmentService {
  async abandon(
    id: string,
    actorId: string,
    idempotencyKey: string,
    expectedVersion: number,
    evaluateAnswered: boolean
  ): Promise<AbandonResult> {
    if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('Định danh không hợp lệ', 400, 'VALIDATION_ERROR');
    if (!mongoose.isObjectIdOrHexString(actorId)) throw new AppError('Định danh không hợp lệ', 400, 'AUTH_UNAUTHORIZED');
    const keyHash = sha256(idempotencyKey);
    const fingerprint = sha256(canonicalize({ action: 'ABANDON_SESSION', targetId: id, expectedVersion, evaluateAnswered }));

    // Bước 1: đã xử lý lệnh này (cùng khoá) → trả lại kết quả theo trạng thái hiện tại của phiên.
    const replay = await this.findReplay(actorId, keyHash, fingerprint);
    if (replay) return this.replayResult(replay);

    try {
      return await transaction(async (mongoSession) => {
        const existing = await OperationRecordModel.findOne({ actorId, route: ABANDON_ROUTE, idempotencyKeyHash: keyHash })
          .session(mongoSession);
        if (existing) {
          this.assertFingerprint(existing.requestFingerprint, fingerprint);
          return this.replayResult(existing);
        }

        // Bước 2: kiểm tra chủ phiên, trạng thái được phép bỏ, version khớp.
        const interview = await InterviewSessionModel.findById(id).session(mongoSession);
        if (!interview) throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
        if (String(interview.userId ?? '') !== actorId) {
          throw new AppError('Bạn không có quyền truy cập phiên phỏng vấn này', 403, 'AUTH_FORBIDDEN');
        }
        if (!(ABANDONABLE_STATUSES as readonly string[]).includes(interview.status)) {
          throw new AppError(
            'Chỉ bỏ được phiên chưa bắt đầu hoặc đang phỏng vấn (không bỏ được khi đang tạo câu hỏi / đang chấm)',
            409,
            'INTERVIEW_NOT_ABANDONABLE'
          );
        }
        if (interview.version !== expectedVersion) {
          throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }

        const now = new Date();
        const aggregateVersion = expectedVersion + 1;

        // Bước 3: kết thúc sớm + chấm phần đã trả lời (chỉ phiên hội thoại, đủ số câu chính).
        if (evaluateAnswered) {
          const gradedAnswers = await this.earlyGradedAnswers(id, interview.status, !!interview.conversation, mongoSession);
          const submissionVersion = (interview.submissionVersion ?? 0) + 1;
          const { operationId } = await enqueueEvaluation(mongoSession, {
            sessionId: id,
            actorId,
            route: ABANDON_ROUTE,
            keyHash,
            fingerprint,
            aggregateVersion,
            submissionVersion,
            answers: gradedAnswers,
          });
          const transition = await InterviewSessionModel.updateOne(
            { _id: id, userId: actorId, status: 'IN_PROGRESS', version: expectedVersion },
            {
              $set: {
                status: 'EVALUATING',
                activeOperationId: operationId,
                submissionVersion,
                endedEarly: true,
                'conversation.stage': 'DONE',
                'conversation.currentQuestionId': null,
                failedStage: null,
                safeErrorCode: null,
              },
              $inc: { version: 1 },
            },
            { session: mongoSession }
          );
          if (transition.modifiedCount !== 1) {
            throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
          }
          return { status: 'EVALUATING' as const, version: aggregateVersion, endedEarly: true, operationId: operationId.toString(), replayed: false };
        }

        // Bước 4: bỏ phiên, không chấm. Biên nhận SUCCEEDED chỉ để chống gửi lặp (worker không nhận lệnh này).
        await new OperationRecordModel({
          actorId,
          route: ABANDON_ROUTE,
          action: 'ABANDON_SESSION',
          targetId: id,
          idempotencyKeyHash: keyHash,
          requestFingerprint: fingerprint,
          status: 'SUCCEEDED',
          aggregateVersion,
          responseRef: interview._id,
          nextAttemptAt: now,
          expiresAt: new Date(now.getTime() + 7 * DAY_MS),
        }).save({ session: mongoSession });

        const transition = await InterviewSessionModel.updateOne(
          { _id: id, userId: actorId, status: interview.status, version: expectedVersion },
          { $set: terminalFields(now, 'USER'), $inc: { version: 1 } },
          { session: mongoSession }
        );
        if (transition.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }
        return { status: 'ABANDONED' as const, version: aggregateVersion, endedEarly: false, replayed: false };
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const concurrent = await this.findReplay(actorId, keyHash, fingerprint);
        if (concurrent) return this.replayResult(concurrent);
      }
      throw error;
    }
  }

  // Job: dong cac phien PENDING / IN_PROGRESS qua lau khong hoat dong. Tra ve so phien da dong.
  async expireInactive(inactivityHours: number, now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - inactivityHours * 60 * 60 * 1000);
    const stale = await InterviewSessionModel.find({
      status: { $in: [...ABANDONABLE_STATUSES] },
      updatedAt: { $lt: cutoff },
    })
      .select({ _id: 1, status: 1, version: 1 })
      .sort({ updatedAt: 1 })
      .limit(INACTIVITY_SWEEP_LIMIT)
      .lean();

    let expired = 0;
    for (const session of stale) {
      // CAS rieng tung phien: neu nguoi dung vua tra loi (version / updatedAt doi) thi bo qua phien do.
      const result = await InterviewSessionModel.updateOne(
        { _id: session._id, status: session.status, version: session.version, updatedAt: { $lt: cutoff } },
        { $set: terminalFields(now, 'INACTIVE'), $inc: { version: 1 } }
      );
      expired += result.modifiedCount;
    }
    return expired;
  }

  // Cac cau duoc cham khi ket thuc som: MAIN + FOLLOW_UP DA tra loi (hoac da bam bo qua). Cau dang hoi do bi bo.
  private async earlyGradedAnswers(
    sessionId: string,
    status: string,
    conversational: boolean,
    mongoSession: mongoose.ClientSession
  ): Promise<{ questionId: string; state: SubmissionAnswerState; candidateAnswer?: string }[]> {
    if (status !== 'IN_PROGRESS' || !conversational) {
      throw new AppError(
        'Chỉ phiên phỏng vấn hội thoại đang diễn ra mới kết thúc sớm và chấm phần đã trả lời được',
        409,
        'EARLY_EVALUATION_NOT_ALLOWED'
      );
    }
    const questions = await InterviewQuestionModel.find({
      sessionId,
      kind: { $in: ['MAIN', 'FOLLOW_UP'] },
      answeredAt: { $ne: null },
    })
      .sort({ order: 1 })
      .session(mongoSession)
      .lean();
    const mainAnswered = questions.filter(
      (q) => q.kind === 'MAIN' && (q.candidateAnswer ?? '').trim().length > 0
    ).length;
    if (mainAnswered < MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION) {
      throw new AppError(
        `Cần trả lời ít nhất ${MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION} câu chính để chấm phần đã trả lời`,
        409,
        'EARLY_EVALUATION_NOT_ALLOWED'
      );
    }
    return questions.map((q) => {
      const text = (q.candidateAnswer ?? '').trim();
      return text
        ? { questionId: q._id.toString(), state: 'ANSWERED' as SubmissionAnswerState, candidateAnswer: text.slice(0, 5000) }
        : { questionId: q._id.toString(), state: 'SKIPPED' as SubmissionAnswerState };
    });
  }

  private async findReplay(actorId: string, keyHash: string, fingerprint: string) {
    const existing = await OperationRecordModel.findOne({ actorId, route: ABANDON_ROUTE, idempotencyKeyHash: keyHash });
    if (!existing) return null;
    this.assertFingerprint(existing.requestFingerprint, fingerprint);
    return existing;
  }

  private assertFingerprint(existing: string, requested: string): void {
    if (existing !== requested) {
      throw new AppError('Idempotency-Key đã được dùng cho một yêu cầu khác', 409, 'IDEMPOTENCY_CONFLICT');
    }
  }

  private replayResult(
    operation: { _id: unknown; action: string; aggregateVersion: number }
  ): AbandonResult {
    const evaluating = operation.action === 'SUBMIT_ANSWERS';
    return {
      status: evaluating ? 'EVALUATING' : 'ABANDONED',
      version: operation.aggregateVersion,
      endedEarly: evaluating,
      ...(evaluating ? { operationId: String(operation._id) } : {}),
      replayed: true,
    };
  }
}
