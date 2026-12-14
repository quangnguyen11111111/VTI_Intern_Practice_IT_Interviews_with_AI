// Tác dụng: ghi một lượt hội thoại xuống DB: chống gửi lặp theo Idempotency-Key (`findReplay`, `replayResponse`), ghi lượt
//   hỏi lại / kéo lại (`recordClarification`) và ghi lượt trả lời (`commitTurn`: câu trả lời, câu kế tiếp, lệnh chấm qua
//   Outbox, CAS phiên), mỗi việc trong MỘT transaction; lệch trạng thái → 409 STATE_CONFLICT.
import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError';
import { AiUsageMetadata } from '../../domain/interview/types';
import { ConversationState } from '../../domain/interview/conversation';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import type { IInterviewQuestionClarification } from '../../models/interview-question.model';
import { OperationRecordModel } from '../../models/operation-record.model';
import { SubmissionAnswerState } from '../../models/interview-submission.model';
import { toClarificationViews } from '../../repositories/interfaces/IInterviewRepository';
import { canonicalize, enqueueEvaluation, isDuplicateKeyError, sha256, transaction } from '../interview/InterviewWorkflowService';
import { summarizeConversation } from './conversation-summary';
import { toQuestionEntity } from './turn-helpers';
import { TurnAction, TurnResponse } from './turn-types';

export const TURN_ROUTE = '/api/v1/interviews/:id/turns';
// Luot cuoi tao them mot OperationRecord SUBMIT_ANSWERS (cham diem qua outbox) — route rieng de
// khong dung chung khoa idempotency voi luot.
const TURN_EVALUATE_ROUTE = '/api/v1/interviews/:id/turns#evaluate';
const DAY_MS = 24 * 60 * 60 * 1000;

const stateConflict = () => new AppError('Trạng thái hoặc lượt hỏi của phiên đã thay đổi', 409, 'STATE_CONFLICT');

// Cong token cua luot vao metadata phien ($inc).
function tokenInc(usage: AiUsageMetadata | null) {
  return usage
    ? {
        'metadata.promptTokens': usage.promptTokenCount,
        'metadata.candidatesTokens': usage.candidatesTokenCount,
        'metadata.totalTokens': usage.totalTokenCount,
      }
    : {};
}

export async function findReplay(actorId: string, keyHash: string, fingerprint: string) {
  const existing = await OperationRecordModel.findOne({ actorId, route: TURN_ROUTE, idempotencyKeyHash: keyHash }).lean();
  if (!existing) return null;
  if (existing.requestFingerprint !== fingerprint) {
    throw new AppError('Idempotency-Key đã được dùng cho một yêu cầu khác', 409, 'IDEMPOTENCY_CONFLICT');
  }
  return existing;
}

// Gui lap cung Idempotency-Key: tra lai ket qua theo trang thai hien tai (khong xu ly lai).
export async function replayResponse(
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

// Hai request cung khoa chay song song: request thua bi loi trung khoa -> tra ket qua cua request thang.
async function replayOnDuplicate(error: unknown, sessionId: string, actorId: string, keyHash: string, fingerprint: string) {
  if (isDuplicateKeyError(error)) {
    const concurrent = await findReplay(actorId, keyHash, fingerprint);
    if (concurrent) return replayResponse(sessionId, concurrent);
  }
  throw error;
}

// CLARIFY-1: ghi mot luot hoi lai trong transaction: OperationRecord CLARIFY_TURN (chong gui lap) -> them lan hoi lai
// vao cau dang hoi (chi khi chua tra loi) -> CAS phien (version + 1, dem clarificationsUsed, cong token).
export async function recordClarification(params: {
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
      if (existing) throw stateConflict();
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
      if (pushed.modifiedCount !== 1) throw stateConflict();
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
          $inc: { version: 1, ...tokenInc(usage) },
        },
        { session: mongoSession }
      );
      if (transition.modifiedCount !== 1) throw stateConflict();
      return true;
    });
  } catch (error) {
    return replayOnDuplicate(error, sessionId, actorId, keyHash, fingerprint);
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

export interface CommitTurnParams {
  session: any;
  sessionId: string;
  actorId: string;
  questionId: string;
  keyHash: string;
  fingerprint: string;
  expectedVersion: number;
  now: Date;
  // Cau tra loi vua nhan.
  skipped: boolean;
  answerText: string;
  inputMode: 'TEXT' | 'VOICE' | 'MIXED';
  answeredCoverage: number | null;
  interviewerReply: { en: string; vi: string; source: string } | null;
  // Cau ke tiep (null khi FINISH) va trang thai hoi thoai moi.
  nextId: mongoose.Types.ObjectId | null;
  nextDoc: Record<string, unknown> | null;
  state: ConversationState;
  // Luot cuoi: cac cau duoc cham (khac rong).
  finishing: boolean;
  gradedAnswers: Array<{ questionId: string; state: SubmissionAnswerState; candidateAnswer?: string }>;
  usage: AiUsageMetadata | null;
}

// Bước 4 của answerTurn: ghi MỌI thay đổi trong một transaction: OperationRecord của lượt → lưu câu trả lời → chèn câu
// kế tiếp → (lượt cuối) enqueueEvaluation tạo lệnh chấm điểm qua Outbox → cập nhật conversation + version bằng CAS.
// Bất kỳ bước nào không khớp (modifiedCount !== 1) → huỷ cả transaction, trả 409.
// Trả null khi ghi xong; trả TurnResponse khi một request trùng khoá chạy song song đã ghi trước (trả lại kết quả đó).
export async function commitTurn(p: CommitTurnParams): Promise<TurnResponse | null> {
  const { session, sessionId, actorId, keyHash, fingerprint, expectedVersion, now } = p;
  try {
    await transaction(async (mongoSession) => {
      const existing = await OperationRecordModel.findOne({
        actorId,
        route: TURN_ROUTE,
        idempotencyKeyHash: keyHash,
      }).session(mongoSession);
      if (existing) throw stateConflict();

      await new OperationRecordModel({
        actorId,
        route: TURN_ROUTE,
        action: 'ANSWER_TURN',
        targetId: sessionId,
        idempotencyKeyHash: keyHash,
        requestFingerprint: fingerprint,
        status: 'SUCCEEDED',
        aggregateVersion: expectedVersion + 1,
        responseRef: p.nextId ?? session._id,
        nextAttemptAt: now,
        expiresAt: new Date(now.getTime() + 7 * DAY_MS),
      }).save({ session: mongoSession });

      const answered = await InterviewQuestionModel.updateOne(
        { _id: p.questionId, sessionId, answeredAt: null },
        {
          $set: {
            candidateAnswer: p.skipped ? null : p.answerText,
            answerInputMode: p.skipped ? null : p.inputMode,
            answerVersion: expectedVersion + 1,
            answeredAt: now,
            localCoverage: p.answeredCoverage,
            ...(p.interviewerReply ? { interviewerReply: p.interviewerReply } : {}),
          },
        },
        { session: mongoSession }
      );
      if (answered.modifiedCount !== 1) throw stateConflict();
      if (p.nextDoc) await InterviewQuestionModel.insertMany([p.nextDoc], { session: mongoSession });

      let evaluationFields: Record<string, unknown> = {};
      if (p.finishing) {
        const submissionVersion = (session.submissionVersion ?? 0) + 1;
        const { operationId } = await enqueueEvaluation(mongoSession, {
          sessionId,
          actorId,
          route: TURN_EVALUATE_ROUTE,
          keyHash,
          fingerprint: sha256(canonicalize({ action: 'SUBMIT_ANSWERS', targetId: sessionId, conversation: true, fingerprint })),
          aggregateVersion: expectedVersion + 1,
          submissionVersion,
          answers: p.gradedAnswers,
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
          'conversation.currentQuestionId': p.questionId,
        },
        {
          $set: { conversation: p.state, ...evaluationFields },
          $inc: { version: 1, ...tokenInc(p.usage) },
        },
        { session: mongoSession }
      );
      if (transition.modifiedCount !== 1) throw stateConflict();
      return true;
    });
  } catch (error) {
    return replayOnDuplicate(error, sessionId, actorId, keyHash, fingerprint);
  }
  return null;
}
