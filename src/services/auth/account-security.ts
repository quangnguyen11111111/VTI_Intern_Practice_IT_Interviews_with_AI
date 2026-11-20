// Tác dụng: Admin khoá tài khoản (có audit log) và người dùng đổi mật khẩu (tăng credentialVersion để
//   vô hiệu token cũ).
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../../models/user.model';
import RefreshToken from '../../models/refresh-token.model';
import { getEnv } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { SafeUser } from '../../types/auth.type';
import { IAuditService } from '../interfaces/IAuditService';
import { runAuditedMutation } from '../audit/audited-mutation';
import { AuditService } from '../audit/AuditService';
import { AuditRepository } from '../../repositories/audit.repository';
import { DUMMY_HASH, formatSafeUser } from './auth-shared';

export const lockUser = async (
  adminUserId: string,
  targetUserId: string,
  requestId: string = crypto.randomUUID(),
  auditService: IAuditService = new AuditService(new AuditRepository()),
): Promise<SafeUser> => {
  const updatedTargetUser = await runAuditedMutation(auditService, {
    actorId: adminUserId,
    targetId: targetUserId,
    resourceType: 'USER',
    action: 'LOCK_USER',
    requestId,
  }, async session => {
      if (adminUserId === targetUserId) {
        throw new AppError('Không thể tự khóa tài khoản của chính mình', 400, 'AUTH_CANNOT_LOCK_SELF');
      }
      const currentAdmin = await User.findById(adminUserId).session(session);
      if (!currentAdmin) {
        throw new AppError('Người dùng không tồn tại', 401, 'AUTH_UNAUTHORIZED');
      }
      if (currentAdmin.status === 'LOCKED') {
        throw new AppError('Tài khoản đã bị khóa', 403, 'AUTH_ACCOUNT_LOCKED');
      }
      if (currentAdmin.status !== 'ACTIVE') {
        throw new AppError('Tài khoản không hoạt động', 401, 'AUTH_UNAUTHORIZED');
      }
      if (currentAdmin.role !== 'ADMIN') {
        throw new AppError('Bạn không có quyền thực hiện hành động này', 403, 'AUTH_FORBIDDEN');
      }

      const targetUser = await User.findById(targetUserId).session(session);
      if (!targetUser) {
        throw new AppError('Người dùng không tồn tại', 404, 'AUTH_USER_NOT_FOUND');
      }

      const updated = await User.findByIdAndUpdate(
        targetUserId,
        { status: 'LOCKED', $inc: { authVersion: 1, credentialVersion: 1 } },
        { session, returnDocument: 'after' }
      );

      // Thu hồi toàn bộ refresh sessions của user bị khóa
      await RefreshToken.updateMany(
        { userId: targetUser._id, isRevoked: false },
        { isRevoked: true, revokedAt: new Date() },
        { session }
      );
      if (!updated) throw new AppError('Người dùng không tồn tại', 404, 'AUTH_USER_NOT_FOUND');
      return { value: updated };
  });

  return formatSafeUser(updatedTargetUser);
};

export const changePassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> => {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('Yêu cầu xác thực', 401, 'AUTH_UNAUTHORIZED');
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('Người dùng không tồn tại', 401, 'AUTH_UNAUTHORIZED');
  }

  if (user.status === 'LOCKED') {
    throw new AppError('Tài khoản đã bị khóa', 403, 'AUTH_ACCOUNT_LOCKED');
  }

  if (user.status !== 'ACTIVE') {
    throw new AppError('Tài khoản không hoạt động', 401, 'AUTH_UNAUTHORIZED');
  }

  if (!user.passwordHash) {
    try {
      await bcrypt.compare(currentPassword, DUMMY_HASH);
    } catch {
      // Bỏ qua lỗi dummy hash nếu có
    }
    throw new AppError('Mật khẩu hiện tại không chính xác', 400, 'AUTH_INVALID_CURRENT_PASSWORD');
  }

  const isCurrentPasswordCorrect = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isCurrentPasswordCorrect) {
    throw new AppError('Mật khẩu hiện tại không chính xác', 400, 'AUTH_INVALID_CURRENT_PASSWORD');
  }

  const isReusingOldPassword = await bcrypt.compare(newPassword, user.passwordHash);
  if (isReusingOldPassword) {
    throw new AppError('Mật khẩu mới không được trùng với mật khẩu hiện tại', 400, 'AUTH_PASSWORD_REUSED');
  }

  const env = getEnv();
  const newPasswordHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updatedUser = await User.findOneAndUpdate(
        { _id: user._id, status: 'ACTIVE', passwordHash: user.passwordHash },
        { passwordHash: newPasswordHash, $inc: { authVersion: 1, credentialVersion: 1 } },
        { session, returnDocument: 'after' }
      );

      if (!updatedUser) {
        const latestUser = await User.findById(user._id).session(session).select('+passwordHash');
        if (!latestUser || latestUser.status !== 'ACTIVE') {
          throw new AppError('Tài khoản không hoạt động', 401, 'AUTH_UNAUTHORIZED');
        }
        throw new AppError(
          'Mật khẩu đã được thay đổi bởi một yêu cầu khác. Vui lòng thử lại.',
          409,
          'AUTH_PASSWORD_CHANGED'
        );
      }

      await RefreshToken.updateMany(
        { userId: user._id, isRevoked: false },
        { isRevoked: true, revokedAt: new Date() },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
};
