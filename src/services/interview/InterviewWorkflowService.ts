// Tác dụng: Luồng phỏng vấn hiện hành (ADR 003): trong transaction tạo `OperationRecord` (idempotency
//   theo `Idempotency-Key`, hash request), đặt quota, ghi `OutboxEvent`, CAS theo `expectedVersion`.
//   Export helper `enqueueEvaluation`, `transaction`, `sha256`… dùng chung với ConversationService.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts (generate/submit/progress có Idempotency-Key) và ConversationService (lượt cuối).
 * Ý tưởng (ADR 003): KHÔNG làm việc nặng trong request. Trong MỘT transaction chỉ ghi:
 *   OperationRecord (lệnh + khoá chống trùng đã băm + dấu vân tay request) → đổi trạng thái phiên bằng CAS theo version
 *   → giữ chỗ quota (UserQuotaLedger RESERVED) → OutboxEvent (việc cần đẩy cho worker). Rồi trả 202 ngay.
 * Gửi lại cùng Idempotency-Key + cùng nội dung → findReplay trả lại biên nhận cũ; cùng khoá khác nội dung → 409.
 * retryEvaluation (C1): phiên chấm lỗi (FAILED + failedStage EVALUATION) → dùng lại bản nộp cũ → enqueueEvaluation
 *   → CAS FAILED → EVALUATING. Tối đa MAX_EVALUATION_RETRIES_PER_DAY lần / 24 giờ.
 * → Đọc tiếp: infrastructure/jobs/OutboxDispatcher.ts → services/interview/InterviewOperationProcessor.ts. Mục 3.7.
 */
import { createHash } from 'node:crypto';
import { inject, injectable } from 'tsyringe';
import mongoose, { ClientSession } from 'mongoose';
import { IInterviewRepository } from '../../repositories/interfaces/IInterviewRepository';
import { AnswerPayload, InterviewSetupPayload } from '../../domain/interview/types';
import { MAX_EVALUATION_RETRIES_PER_DAY, QUESTION_COUNT } from '../../domain/interview/constants';
import { AppError } from '../../utils/AppError';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { OperationRecordModel } from '../../models/operation-record.model';
import { ParseQualityGuard, rejectionError } from '../intake/ParseQualityGuard';
import { OutboxEventModel } from '../../models/outbox-event.model';
import {
  InterviewSubmissionModel,
  SubmissionAnswerState
} from '../../models/interview-submission.model';
import { UserQuotaLedgerModel } from '../../models/user-quota-ledger.model';

const GENERATE_ROUTE = '/api/v1/interviews/:id/generate';
const SUBMIT_ROUTE = '/api/v1/interviews/:id/submit';
const RETRY_EVALUATION_ROUTE = '/api/v1/interviews/:id/evaluation/retry';

export interface SubmitAnswerInput {
  questionId: string;
  state: SubmissionAnswerState;
  candidateAnswer?: string;
}

export interface OperationReceipt {
  operationId: string;
  action: 'GENERATE_QUESTIONS' | 'SUBMIT_ANSWERS';
  targetId: string;
  status: 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';
  aggregateVersion: number;
  responseRef?: string;
  safeErrorCode?: string;
  replayed: boolean;
}

export const sha256 = (value: string): string =>
  createHash('sha256').update(value, 'utf8').digest('hex');

export const canonicalize = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => `${JSON.stringify(key)}:${canonicalize(nested)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
};

export const transaction = async <T>(work: (session: ClientSession) => Promise<T>): Promise<T> => {
  const mongoSession = await mongoose.startSession();
  let result: T | undefined;
  try {
    await mongoSession.withTransaction(async () => {
      result = await work(mongoSession);
    });
  } finally {
    await mongoSession.endSession();
  }
  if (result === undefined) {
    throw new AppError('Không thể hoàn tất giao dịch', 503, 'DEPENDENCY_UNAVAILABLE');
  }
  return result;
};

export const isDuplicateKeyError = (error: unknown): boolean =>
  (error as { code?: number })?.code === 11000;

export interface EvaluationEnqueueInput {
  sessionId: string;
  actorId: string;
  route: string;
  keyHash: string;
  fingerprint: string;
  // Version cua phien SAU khi chuyen sang EVALUATING (= expectedVersion + 1).
  aggregateVersion: number;
  submissionVersion: number;
  answers: { questionId: string; state: SubmissionAnswerState; candidateAnswer?: string }[];
}

// Loi chung cua "nop bai": OperationRecord + InterviewSubmission + so quota + OutboxEvent cham diem.
// Goi BEN TRONG transaction; caller tu chuyen phien sang EVALUATING (CAS theo version).
// Dung boi submitAnswers (phien bai thi) va ConversationService (luot cuoi cua phien hoi thoai).
export async function enqueueEvaluation(
  mongoSession: ClientSession,
  input: EvaluationEnqueueInput
): Promise<{ operation: InstanceType<typeof OperationRecordModel>; operationId: mongoose.Types.ObjectId }> {
  const operationId = new mongoose.Types.ObjectId();
  const submissionId = new mongoose.Types.ObjectId();
  const operation = new OperationRecordModel({
    _id: operationId,
    actorId: input.actorId,
    route: input.route,
    action: 'SUBMIT_ANSWERS',
    targetId: input.sessionId,
    idempotencyKeyHash: input.keyHash,
    requestFingerprint: input.fingerprint,
    status: 'PENDING',
    aggregateVersion: input.aggregateVersion,
    responseRef: submissionId,
    nextAttemptAt: new Date()
  });
  await operation.save({ session: mongoSession });

  await new InterviewSubmissionModel({
    _id: submissionId,
    sessionId: input.sessionId,
    ownerId: input.actorId,
    submissionVersion: input.submissionVersion,
    operationId,
    answers: input.answers,
    answerFingerprint: input.fingerprint,
    status: 'ACCEPTED'
  }).save({ session: mongoSession });

  await new UserQuotaLedgerModel({
    actorId: input.actorId,
    operationId,
    quotaType: 'AI_EVALUATION',
    reservedUnits: 1,
    status: 'RESERVED'
  }).save({ session: mongoSession });

  await new OutboxEventModel({
    businessKey: `EVALUATE:${input.sessionId}:${input.submissionVersion}`,
    eventType: 'INTERVIEW_EVALUATION_REQUESTED',
    aggregateId: input.sessionId,
    aggregateVersion: input.aggregateVersion,
    operationId,
    status: 'PENDING',
    nextAttemptAt: new Date()
  }).save({ session: mongoSession });

  return { operation, operationId };
}

@injectable()
export class InterviewWorkflowService {
  constructor(@inject('IInterviewRepository') private interviewRepo: IInterviewRepository) {}

  async createInterviewSession(setupData: InterviewSetupPayload, actorId: string) {
    this.requireObjectId(actorId, 'AUTH_UNAUTHORIZED');
    return this.interviewRepo.create(setupData, actorId);
  }

  async createInterviewSessionFromJD(
    setupData: Omit<InterviewSetupPayload, 'jdText'>,
    fileBuffer: Buffer,
    mimeType: string,
    actorId: string
  ) {
    const { FileParserFactory } = await import('../../utils/parsers/FileParserFactory');
    const parser = FileParserFactory.getParser(mimeType);
    const jdText = await parser.parse(fileBuffer);
    // Cùng bộ chặn với /intake/jd: file không phải JD (hoặc là CV) bị từ chối trước khi tạo phiên.
    const guard = new ParseQualityGuard().evaluate(jdText, 'JD');
    if (!guard.accepted) throw rejectionError(guard.rejectReason!);
    return this.createInterviewSession(
      { ...setupData, jdText: jdText.substring(0, 10000) },
      actorId
    );
  }

  async getInterviewSession(id: string, actorId?: string) {
    const interview = await this.interviewRepo.findById(id);
    if (!interview) {
      throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
    }
    if (actorId && interview.userId !== actorId) {
      throw new AppError('Bạn không có quyền truy cập phiên phỏng vấn này', 403, 'AUTH_FORBIDDEN');
    }
    return interview;
  }

  async generateQuestions(
    id: string,
    actorId: string,
    idempotencyKey: string
  ): Promise<OperationReceipt> {
    this.requireObjectId(id, 'VALIDATION_ERROR');
    this.requireObjectId(actorId, 'AUTH_UNAUTHORIZED');
    const keyHash = sha256(idempotencyKey);
    const fingerprint = sha256(canonicalize({ action: 'GENERATE_QUESTIONS', targetId: id }));
    // Bước 1: đã nhận lệnh này rồi (cùng khoá, cùng nội dung) → trả lại biên nhận cũ.
    const replay = await this.findReplay(actorId, GENERATE_ROUTE, keyHash, fingerprint);
    if (replay) return this.toReceipt(replay, true);

    try {
      return await transaction(async (mongoSession) => {
        const existing = await OperationRecordModel.findOne({
          actorId,
          route: GENERATE_ROUTE,
          idempotencyKeyHash: keyHash
        }).session(mongoSession);
        if (existing) {
          this.assertFingerprint(existing.requestFingerprint, fingerprint);
          return this.toReceipt(existing, true);
        }

        const interview = await InterviewSessionModel.findById(id).session(mongoSession);
        this.assertOwnedInterview(interview, actorId);
        if (interview!.status !== 'PENDING') {
          throw new AppError('Trạng thái phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }

        // Bước 2 (trong transaction): ghi lệnh OperationRecord PENDING cho worker.
        const operationId = new mongoose.Types.ObjectId();
        const aggregateVersion = interview!.version + 1;
        const operation = new OperationRecordModel({
          _id: operationId,
          actorId,
          route: GENERATE_ROUTE,
          action: 'GENERATE_QUESTIONS',
          targetId: id,
          idempotencyKeyHash: keyHash,
          requestFingerprint: fingerprint,
          status: 'PENDING',
          aggregateVersion,
          responseRef: interview!._id,
          nextAttemptAt: new Date()
        });
        await operation.save({ session: mongoSession });

        // Bước 3: CAS phiên PENDING → GENERATING (điều kiện có version: request song song chỉ một cái thắng).
        const transition = await InterviewSessionModel.updateOne(
          { _id: id, userId: actorId, status: 'PENDING', version: interview!.version },
          {
            $set: {
              status: 'GENERATING',
              activeOperationId: operationId,
              failedStage: null,
              safeErrorCode: null
            },
            $inc: { version: 1 }
          },
          { session: mongoSession }
        );
        if (transition.modifiedCount !== 1) {
          throw new AppError('Trạng thái phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }

        // Bước 4: giữ chỗ quota (RESERVED); worker chốt khi xong, trả lại khi thất bại hẳn.
        await new UserQuotaLedgerModel({
          actorId,
          operationId,
          quotaType: 'AI_GENERATION',
          reservedUnits: 1,
          status: 'RESERVED'
        }).save({ session: mongoSession });

        // Bước 5: ghi "việc cần làm" vào Outbox, cùng transaction nên không thể có lệnh mà thiếu việc (hoặc ngược lại).
        // OutboxDispatcher sẽ đẩy nó thành job GENERATE_QUESTIONS.
        await new OutboxEventModel({
          businessKey: `GENERATE:${id}:${aggregateVersion}`,
          eventType: 'INTERVIEW_GENERATION_REQUESTED',
          aggregateId: id,
          aggregateVersion,
          operationId,
          status: 'PENDING',
          nextAttemptAt: new Date()
        }).save({ session: mongoSession });

        return this.toReceipt(operation, false);
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const concurrentReplay = await this.findReplay(actorId, GENERATE_ROUTE, keyHash, fingerprint);
        if (concurrentReplay) return this.toReceipt(concurrentReplay, true);
      }
      throw error;
    }
  }

  async submitAnswers(
    id: string,
    actorId: string,
    idempotencyKey: string,
    expectedVersion: number,
    answers: SubmitAnswerInput[]
  ): Promise<OperationReceipt> {
    this.requireObjectId(id, 'VALIDATION_ERROR');
    this.requireObjectId(actorId, 'AUTH_UNAUTHORIZED');
    const normalizedAnswers = [...answers]
      .map((answer) => ({
        questionId: answer.questionId,
        state: answer.state,
        ...(answer.state === 'ANSWERED' ? { candidateAnswer: answer.candidateAnswer!.trim() } : {})
      }))
      .sort((left, right) => left.questionId.localeCompare(right.questionId));
    const keyHash = sha256(idempotencyKey);
    const fingerprint = sha256(canonicalize({
      action: 'SUBMIT_ANSWERS',
      targetId: id,
      expectedVersion,
      answers: normalizedAnswers
    }));
    const replay = await this.findReplay(actorId, SUBMIT_ROUTE, keyHash, fingerprint);
    if (replay) return this.toReceipt(replay, true);

    try {
      return await transaction(async (mongoSession) => {
        const existing = await OperationRecordModel.findOne({
          actorId,
          route: SUBMIT_ROUTE,
          idempotencyKeyHash: keyHash
        }).session(mongoSession);
        if (existing) {
          this.assertFingerprint(existing.requestFingerprint, fingerprint);
          return this.toReceipt(existing, true);
        }

        const interview = await InterviewSessionModel.findById(id).session(mongoSession);
        this.assertOwnedInterview(interview, actorId);
        if (interview!.status !== 'IN_PROGRESS' || interview!.version !== expectedVersion) {
          throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }
        if (interview!.conversation) {
          throw new AppError(
            'Phiên phỏng vấn hội thoại phải trả lời theo từng lượt (POST /interviews/:id/turns)',
            409,
            'CONVERSATION_SESSION'
          );
        }

        const questions = await InterviewQuestionModel.find({ sessionId: id })
          .sort({ order: 1 })
          .session(mongoSession);
        const persistedIds = questions.map((question) => question._id.toString()).sort();
        const submittedIds = normalizedAnswers.map((answer) => answer.questionId).sort();
        if (
          questions.length !== QUESTION_COUNT ||
          submittedIds.length !== QUESTION_COUNT ||
          submittedIds.some((questionId, index) => questionId !== persistedIds[index])
        ) {
          throw new AppError('Câu trả lời không khớp bộ câu hỏi của phiên', 400, 'VALIDATION_ERROR');
        }

        const aggregateVersion = expectedVersion + 1;
        const submissionVersion = interview!.submissionVersion + 1;
        const { operation, operationId } = await enqueueEvaluation(mongoSession, {
          sessionId: id,
          actorId,
          route: SUBMIT_ROUTE,
          keyHash,
          fingerprint,
          aggregateVersion,
          submissionVersion,
          answers: normalizedAnswers
        });

        const transition = await InterviewSessionModel.updateOne(
          { _id: id, userId: actorId, status: 'IN_PROGRESS', version: expectedVersion },
          {
            $set: {
              status: 'EVALUATING',
              activeOperationId: operationId,
              submissionVersion,
              failedStage: null,
              safeErrorCode: null
            },
            $inc: { version: 1 }
          },
          { session: mongoSession }
        );
        if (transition.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }

        await InterviewQuestionModel.bulkWrite(
          normalizedAnswers.map((answer) => ({
            updateOne: {
              filter: { _id: answer.questionId, sessionId: id },
              update: {
                $set: {
                  candidateAnswer: answer.state === 'ANSWERED' ? answer.candidateAnswer : null,
                  answerVersion: aggregateVersion
                }
              }
            }
          })),
          { session: mongoSession }
        );

        return this.toReceipt(operation, false);
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const concurrentReplay = await this.findReplay(actorId, SUBMIT_ROUTE, keyHash, fingerprint);
        if (concurrentReplay) return this.toReceipt(concurrentReplay, true);
      }
      throw error;
    }
  }

  // C1: cham lai mot phien da cham loi (FAILED + failedStage EVALUATION) bang CHINH ban nop cu.
  // Giong submitAnswers nhung: khong nhan cau tra loi moi (lay tu InterviewSubmission FAILED gan nhat),
  // CAS FAILED -> EVALUATING, toi da MAX_EVALUATION_RETRIES_PER_DAY lan / 24 gio / phien.
  // Khong tru quota phong van ngay (route khong gan InterviewQuotaMiddleware); ledger AI_EVALUATION chi de thong ke.
  async retryEvaluation(
    id: string,
    actorId: string,
    idempotencyKey: string,
    expectedVersion: number
  ): Promise<OperationReceipt> {
    this.requireObjectId(id, 'VALIDATION_ERROR');
    this.requireObjectId(actorId, 'AUTH_UNAUTHORIZED');
    const keyHash = sha256(idempotencyKey);
    const fingerprint = sha256(canonicalize({ action: 'RETRY_EVALUATION', targetId: id, expectedVersion }));
    const replay = await this.findReplay(actorId, RETRY_EVALUATION_ROUTE, keyHash, fingerprint);
    if (replay) return this.toReceipt(replay, true);

    try {
      return await transaction(async (mongoSession) => {
        const existing = await OperationRecordModel.findOne({
          actorId,
          route: RETRY_EVALUATION_ROUTE,
          idempotencyKeyHash: keyHash
        }).session(mongoSession);
        if (existing) {
          this.assertFingerprint(existing.requestFingerprint, fingerprint);
          return this.toReceipt(existing, true);
        }

        const interview = await InterviewSessionModel.findById(id).session(mongoSession);
        this.assertOwnedInterview(interview, actorId);
        if (interview!.status !== 'FAILED' || interview!.failedStage !== 'EVALUATION') {
          throw new AppError('Chỉ chấm lại được phiên bị lỗi ở bước chấm điểm', 409, 'EVALUATION_NOT_RETRYABLE');
        }
        if (interview!.version !== expectedVersion) {
          throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }

        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recentRetries = await OperationRecordModel.countDocuments({
          targetId: id,
          route: RETRY_EVALUATION_ROUTE,
          createdAt: { $gte: since }
        }).session(mongoSession);
        if (recentRetries >= MAX_EVALUATION_RETRIES_PER_DAY) {
          throw new AppError(
            `Đã chấm lại ${MAX_EVALUATION_RETRIES_PER_DAY} lần trong 24 giờ, vui lòng thử lại sau`,
            429,
            'EVALUATION_RETRY_LIMIT'
          );
        }

        // Ban nop da bi cham loi gan nhat: cau tra loi nguoi dung KHONG phai nhap lai.
        const lastSubmission = await InterviewSubmissionModel.findOne({ sessionId: id, status: 'FAILED' })
          .sort({ submissionVersion: -1 })
          .session(mongoSession);
        if (!lastSubmission) {
          throw new AppError('Không tìm thấy bản nộp để chấm lại', 409, 'EVALUATION_NOT_RETRYABLE');
        }

        const aggregateVersion = expectedVersion + 1;
        const submissionVersion = interview!.submissionVersion + 1;
        const { operation, operationId } = await enqueueEvaluation(mongoSession, {
          sessionId: id,
          actorId,
          route: RETRY_EVALUATION_ROUTE,
          keyHash,
          fingerprint,
          aggregateVersion,
          submissionVersion,
          answers: lastSubmission.answers.map((answer) => ({
            questionId: answer.questionId.toString(),
            state: answer.state,
            ...(answer.candidateAnswer ? { candidateAnswer: answer.candidateAnswer } : {})
          }))
        });

        // CAS FAILED -> EVALUATING. Bo moc xoa du lieu cua phien FAILED (se dat lai khi COMPLETED / FAILED lan nua).
        // Giu provisionalEvaluation de giao dien van hien diem so bo trong luc cho.
        const transition = await InterviewSessionModel.updateOne(
          { _id: id, userId: actorId, status: 'FAILED', failedStage: 'EVALUATION', version: expectedVersion },
          {
            $set: {
              status: 'EVALUATING',
              activeOperationId: operationId,
              submissionVersion,
              failedStage: null,
              safeErrorCode: null,
              terminalAt: null,
              contentPurgeAt: null,
              recordPurgeAt: null
            },
            $inc: { version: 1 }
          },
          { session: mongoSession }
        );
        if (transition.modifiedCount !== 1) {
          throw new AppError('Trạng thái hoặc phiên bản phiên đã thay đổi', 409, 'STATE_CONFLICT');
        }

        return this.toReceipt(operation, false);
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const concurrentReplay = await this.findReplay(actorId, RETRY_EVALUATION_ROUTE, keyHash, fingerprint);
        if (concurrentReplay) return this.toReceipt(concurrentReplay, true);
      }
      throw error;
    }
  }

  async saveProgress(
    id: string,
    actorId: string,
    expectedVersion: number,
    answers: AnswerPayload[]
  ): Promise<{ version: number; status: 'IN_PROGRESS' }> {
    this.requireObjectId(id, 'VALIDATION_ERROR');
    this.requireObjectId(actorId, 'AUTH_UNAUTHORIZED');

    return transaction(async (mongoSession) => {
      const interview = await InterviewSessionModel.findById(id).session(mongoSession);
      this.assertOwnedInterview(interview, actorId);
      if (interview!.status !== 'IN_PROGRESS' || interview!.version !== expectedVersion) {
        throw new AppError('Bản lưu nháp đã cũ', 409, 'VERSION_CONFLICT');
      }

      const questionIds = answers.map((answer) => answer.questionId);
      const matchedQuestions = await InterviewQuestionModel.countDocuments({
        _id: { $in: questionIds },
        sessionId: id
      }).session(mongoSession);
      if (matchedQuestions !== questionIds.length) {
        throw new AppError('Câu trả lời không thuộc phiên phỏng vấn', 400, 'VALIDATION_ERROR');
      }

      const nextVersion = expectedVersion + 1;
      const transition = await InterviewSessionModel.updateOne(
        { _id: id, userId: actorId, status: 'IN_PROGRESS', version: expectedVersion },
        { $inc: { version: 1 } },
        { session: mongoSession }
      );
      if (transition.modifiedCount !== 1) {
        throw new AppError('Bản lưu nháp đã cũ', 409, 'VERSION_CONFLICT');
      }

      await InterviewQuestionModel.bulkWrite(
        answers.map((answer) => ({
          updateOne: {
            filter: { _id: answer.questionId, sessionId: id },
            update: {
              $set: { candidateAnswer: answer.candidateAnswer, answerVersion: nextVersion }
            }
          }
        })),
        { session: mongoSession }
      );
      return { version: nextVersion, status: 'IN_PROGRESS' as const };
    });
  }

  private async findReplay(
    actorId: string,
    route: string,
    keyHash: string,
    fingerprint: string
  ) {
    const existing = await OperationRecordModel.findOne({
      actorId,
      route,
      idempotencyKeyHash: keyHash
    });
    if (!existing) return null;
    this.assertFingerprint(existing.requestFingerprint, fingerprint);
    return existing;
  }

  private assertFingerprint(existing: string, requested: string): void {
    if (existing !== requested) {
      throw new AppError(
        'Idempotency-Key đã được dùng cho một yêu cầu khác',
        409,
        'IDEMPOTENCY_CONFLICT'
      );
    }
  }

  private assertOwnedInterview(
    interview: { userId?: { toString(): string } | string | null } | null,
    actorId: string
  ): void {
    if (!interview) {
      throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
    }
    if (String(interview.userId ?? '') !== actorId) {
      throw new AppError('Bạn không có quyền truy cập phiên phỏng vấn này', 403, 'AUTH_FORBIDDEN');
    }
  }

  private requireObjectId(value: string, code: string): void {
    if (!mongoose.isObjectIdOrHexString(value)) {
      throw new AppError('Định danh không hợp lệ', 400, code);
    }
  }

  private toReceipt(operation: any, replayed: boolean): OperationReceipt {
    return {
      operationId: operation._id.toString(),
      action: operation.action,
      targetId: operation.targetId.toString(),
      status: operation.status,
      aggregateVersion: operation.aggregateVersion,
      ...(operation.responseRef ? { responseRef: operation.responseRef.toString() } : {}),
      ...(operation.safeErrorCode ? { safeErrorCode: operation.safeErrorCode } : {}),
      replayed
    };
  }
}
