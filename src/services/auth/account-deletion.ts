// Tác dụng: Xoá tài khoản theo yêu cầu của chính người dùng (M3): xác nhận lại danh tính, rồi xoá hẳn trong MỘT
//   transaction mọi dữ liệu gắn với người đó (CV, JD, Fit, CV theo JD, phiên phỏng vấn, hạn mức, token) và tài khoản.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: controllers/profile.controller.ts (DELETE /api/v1/profile).
 * Xác nhận lại: tài khoản có mật khẩu → phải nhập đúng mật khẩu; tài khoản chỉ đăng nhập Google → phải gõ đúng
 *   cụm xác nhận ACCOUNT_DELETION_CONFIRMATION. Sai → 400, không xoá gì.
 * Thứ tự xoá (cùng transaction, lỗi giữa chừng thì không mất gì):
 *   phiên phỏng vấn → câu hỏi, bản nộp, kết quả chấm, outbox; thao tác nền (OperationRecord) → lượt dùng AI, sổ quota;
 *   bộ đệm kết quả chấm (SCORE-1);
 *   hồ sơ CV / JD / FitAssessment (gồm bản nháp CV theo JD); hạn mức ngày; refresh token, OTP; cuối cùng là User.
 * Log chỉ ghi số bản ghi đã xoá theo loại, không ghi email / id gốc (actorIdHash là hash).
 * Giữ lại có chủ đích: AuditLog của thao tác ADMIN (người dùng thường không có), RetentionRun (số đếm tổng, không có
 *   danh tính), log ứng dụng (đã lọc, tự hết hạn 30 ngày), bản sao lưu (tối đa 90 ngày, xem docs/data-retention.md).
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../../models/user.model';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { InterviewSubmissionModel } from '../../models/interview-submission.model';
import { InterviewEvaluationResultModel } from '../../models/interview-evaluation-result.model';
import { EvaluationCacheModel } from '../../models/evaluation-cache.model';
import { OperationRecordModel } from '../../models/operation-record.model';
import { OutboxEventModel } from '../../models/outbox-event.model';
import { ProviderUsageAttemptModel } from '../../models/provider-usage-attempt.model';
import { UserQuotaLedgerModel } from '../../models/user-quota-ledger.model';
import CandidateProfile from '../../models/candidate-profile.model';
import JobRequirementProfile from '../../models/job-requirement-profile.model';
import FitAssessment from '../../models/fit-assessment.model';
import { InterviewQuotaModel } from '../../models/interview-quota.model';
import { IntakeQuotaModel } from '../../models/intake-quota.model';
import SttQuotaModel from '../../models/stt-quota.model';
import RefreshToken from '../../models/refresh-token.model';
import PasswordResetOtp from '../../models/password-reset-otp.model';
import { AppError } from '../../utils/AppError';
import { DUMMY_HASH } from './auth-shared';
import { hashActorId, logger } from '../../infrastructure/logging/logger';

export const ACCOUNT_DELETION_CONFIRMATION = 'XOA TAI KHOAN';

export interface DeleteAccountInput {
  password?: string;
  confirmation?: string;
}

export type AccountDeletionCounts = Record<string, number>;

async function assertIdentity(userId: string, input: DeleteAccountInput) {
  const user = await User.findOne({ _id: userId, status: 'ACTIVE' }).select('+passwordHash');
  if (!user) throw new AppError('Người dùng không tồn tại hoặc không hoạt động', 401, 'AUTH_UNAUTHORIZED');
  if (user.passwordHash) {
    const ok = await bcrypt.compare(input.password ?? '', user.passwordHash);
    if (!ok) throw new AppError('Mật khẩu không chính xác', 400, 'ACCOUNT_DELETE_PASSWORD_INVALID');
  } else {
    // Tai khoan chi dang nhap Google: khong co mat khau de hoi lai -> bat go cum xac nhan.
    await bcrypt.compare('constant-time', DUMMY_HASH).catch(() => undefined);
    if ((input.confirmation ?? '').trim().toUpperCase() !== ACCOUNT_DELETION_CONFIRMATION) {
      throw new AppError(`Hãy gõ đúng "${ACCOUNT_DELETION_CONFIRMATION}" để xác nhận`, 400, 'ACCOUNT_DELETE_CONFIRMATION_INVALID');
    }
  }
  return user;
}

export async function deleteAccount(userId: string, input: DeleteAccountInput): Promise<AccountDeletionCounts> {
  const user = await assertIdentity(userId, input);
  const objectId = user._id as mongoose.Types.ObjectId;
  const idString = objectId.toString();
  const counts: AccountDeletionCounts = {};
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const del = async (name: string, model: mongoose.Model<any>, filter: Record<string, unknown>) => {
        const result = await model.deleteMany(filter, { session });
        counts[name] = (counts[name] ?? 0) + result.deletedCount;
      };
      // Bao toan khi withTransaction chay lai callback (loi tam thoi): dem lai tu dau.
      for (const key of Object.keys(counts)) delete counts[key];

      const sessionIds = (await InterviewSessionModel.find({ userId: objectId }).select('_id').session(session).lean()).map((s) => s._id);
      const operationIds = (await OperationRecordModel.find({ actorId: objectId }).select('_id').session(session).lean()).map((o) => o._id);

      await del('interviewQuestions', InterviewQuestionModel, { sessionId: { $in: sessionIds } });
      await del('interviewSubmissions', InterviewSubmissionModel, { $or: [{ sessionId: { $in: sessionIds } }, { ownerId: objectId }] });
      await del('evaluationResults', InterviewEvaluationResultModel, { sessionId: { $in: sessionIds } });
      await del('outboxEvents', OutboxEventModel, { $or: [{ aggregateId: { $in: sessionIds } }, { operationId: { $in: operationIds } }] });
      await del('providerUsageAttempts', ProviderUsageAttemptModel, { operationId: { $in: operationIds } });
      await del('quotaLedger', UserQuotaLedgerModel, { actorId: objectId });
      await del('operations', OperationRecordModel, { actorId: objectId });
      await del('interviewSessions', InterviewSessionModel, { userId: objectId });
      await del('evaluationCache', EvaluationCacheModel, { userId: idString }); // evaluationCache van luu userId kieu String (bang ky thuat)

      await del('fitAssessments', FitAssessment, { userId: objectId });
      await del('candidateProfiles', CandidateProfile, { userId: objectId });
      await del('jobProfiles', JobRequirementProfile, { userId: objectId });

      await del('interviewQuotas', InterviewQuotaModel, { userId: objectId });
      await del('intakeQuotas', IntakeQuotaModel, { userId: objectId });
      await del('sttQuotas', SttQuotaModel, { userId: objectId });
      await del('refreshTokens', RefreshToken, { userId: objectId });
      await del('passwordResetOtps', PasswordResetOtp, { userId: objectId });
      await del('users', User, { _id: objectId });
    });
  } finally {
    await session.endSession();
  }
  logger.info('account.deleted', { actorIdHash: hashActorId(idString), deleted: Object.values(counts).reduce((sum, n) => sum + n, 0) });
  return counts;
}
