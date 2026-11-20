// Tác dụng: Làm mới token (xoay vòng refresh token, phát hiện token cũ bị dùng lại thì thu hồi cả
//   "token family") và đăng xuất idempotent.
import mongoose from 'mongoose';
import User from '../../models/user.model';
import RefreshToken from '../../models/refresh-token.model';
import { generateAuthTokens, getRefreshTokenExpiry, hashToken, verifyRefreshToken } from '../../utils/token';
import { AppError } from '../../utils/AppError';
import { AuthResponseData, JwtTokenPayload } from '../../types/auth.type';
import { hasValidRefreshIdentity, formatSafeUser } from './auth-shared';

export const refreshAuthTokens = async (
  rawRefreshToken: string
): Promise<AuthResponseData> => {
  let payload: JwtTokenPayload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Refresh token không hợp lệ hoặc đã hết hạn', 401, 'AUTH_INVALID_REFRESH_TOKEN');
  }

  if (!hasValidRefreshIdentity(payload)) {
    throw new AppError('Refresh token không hợp lệ', 401, 'AUTH_INVALID_REFRESH_TOKEN');
  }

  const computedTokenHash = hashToken(rawRefreshToken);

  let responseData: AuthResponseData | null = null;
  let customErrorToThrow: AppError | null = null;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findById(payload.sub).session(session);
      if (!user) {
        throw new AppError('Người dùng không tồn tại', 401, 'AUTH_UNAUTHORIZED');
      }

      // Kiểm tra LOCKED trước để nhất quán trả về 403 AUTH_ACCOUNT_LOCKED
      if (user.status === 'LOCKED') {
        await RefreshToken.updateMany(
          { userId: user._id, isRevoked: false },
          { isRevoked: true, revokedAt: new Date() },
          { session }
        );
        throw new AppError('Tài khoản đã bị khóa', 403, 'AUTH_ACCOUNT_LOCKED');
      }

      if (user.status !== 'ACTIVE') {
        throw new AppError('Tài khoản không hoạt động', 401, 'AUTH_UNAUTHORIZED');
      }

      if (payload.credentialVersion !== (user.credentialVersion ?? 0)) {
        throw new AppError(
          'Refresh token không hợp lệ hoặc đã hết hạn',
          401,
          'AUTH_INVALID_REFRESH_TOKEN'
        );
      }

      // Bắt buộc tra cứu bằng toàn bộ jti, tokenHash, userId và sessionId
      const existingSession = await RefreshToken.findOne({
        jti: payload.jti,
        tokenHash: computedTokenHash,
        userId: user._id,
        sessionId: payload.sessionId,
      }).session(session);

      if (!existingSession) {
        throw new AppError('Refresh token không hợp lệ hoặc không tồn tại', 401, 'AUTH_INVALID_REFRESH_TOKEN');
      }

      if (existingSession.isRevoked) {
        // Reuse detected! Thu hồi toàn bộ session trong cùng token family (userId + sessionId)
        await RefreshToken.updateMany(
          { userId: user._id, sessionId: payload.sessionId, isRevoked: false },
          { isRevoked: true, revokedAt: new Date() },
          { session }
        );
        await User.updateOne(
          { _id: user._id },
          { $inc: { authVersion: 1 } },
          { session }
        );
        customErrorToThrow = new AppError(
          'Refresh token đã bị thu hồi. Phát hiện dấu hiệu tái sử dụng token',
          401,
          'AUTH_TOKEN_REVOKED'
        );
        return;
      }

      if (existingSession.expiresAt < new Date()) {
        throw new AppError('Refresh token đã hết hạn', 401, 'AUTH_EXPIRED_REFRESH_TOKEN');
      }

      // Atomically thu hồi token cũ
      const updatedSession = await RefreshToken.findOneAndUpdate(
        { _id: existingSession._id, isRevoked: false },
        { isRevoked: true, revokedAt: new Date() },
        { session, returnDocument: 'after' }
      );

      if (!updatedSession) {
        await RefreshToken.updateMany(
          { userId: user._id, sessionId: payload.sessionId, isRevoked: false },
          { isRevoked: true, revokedAt: new Date() },
          { session }
        );
        await User.updateOne(
          { _id: user._id },
          { $inc: { authVersion: 1 } },
          { session }
        );
        customErrorToThrow = new AppError('Refresh token đã bị thu hồi', 401, 'AUTH_TOKEN_REVOKED');
        return;
      }

      // Atomically xác nhận user vẫn ACTIVE và tăng authVersion
      const updatedUser = await User.findOneAndUpdate(
        { _id: user._id, status: 'ACTIVE' },
        { $inc: { authVersion: 1 } },
        { session, returnDocument: 'after' }
      );

      if (!updatedUser) {
        const latestUser = await User.findById(user._id).session(session);
        if (latestUser?.status === 'LOCKED') {
          await RefreshToken.updateMany(
            { userId: user._id, isRevoked: false },
            { isRevoked: true, revokedAt: new Date() },
            { session }
          );
          throw new AppError('Tài khoản đã bị khóa', 403, 'AUTH_ACCOUNT_LOCKED');
        }
        throw new AppError('Tài khoản không hoạt động', 401, 'AUTH_UNAUTHORIZED');
      }

      // Cấp cặp token mới cho cùng sessionId với role và credentialVersion hiện tại trong DB
      const tokenData = generateAuthTokens(
        updatedUser._id.toString(),
        updatedUser.role,
        existingSession.sessionId,
        undefined,
        updatedUser.credentialVersion ?? 0
      );

      const expiresAt = getRefreshTokenExpiry(tokenData.refreshToken);

      await RefreshToken.create(
        [
          {
            userId: updatedUser._id,
            sessionId: existingSession.sessionId,
            tokenHash: hashToken(tokenData.refreshToken),
            jti: tokenData.jti,
            isRevoked: false,
            expiresAt,
          },
        ],
        { session }
      );

      responseData = {
        user: formatSafeUser(updatedUser),
        tokens: {
          accessToken: tokenData.accessToken,
          refreshToken: tokenData.refreshToken,
        },
      };
    });
  } finally {
    await session.endSession();
  }

  if (customErrorToThrow) {
    throw customErrorToThrow;
  }

  if (!responseData) {
    throw new AppError('Làm mới token thất bại', 500, 'INTERNAL_SERVER_ERROR');
  }

  return responseData;
};

export const logoutUser = async (rawRefreshToken: string): Promise<void> => {
  let payload: JwtTokenPayload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Refresh token không hợp lệ hoặc đã hết hạn', 401, 'AUTH_INVALID_REFRESH_TOKEN');
  }

  if (!hasValidRefreshIdentity(payload)) {
    throw new AppError('Refresh token không hợp lệ', 401, 'AUTH_INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(rawRefreshToken);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findById(payload.sub).session(session);
      if (!user) {
        throw new AppError('Người dùng không tồn tại', 401, 'AUTH_UNAUTHORIZED');
      }

      // Bắt buộc tra cứu bằng toàn bộ jti, tokenHash, userId và sessionId
      const existingSession = await RefreshToken.findOne({
        jti: payload.jti,
        tokenHash,
        userId: user._id,
        sessionId: payload.sessionId,
      }).session(session);

      if (!existingSession) {
        throw new AppError('Phiên đăng nhập không tồn tại hoặc đã bị thu hồi', 401, 'AUTH_INVALID_REFRESH_TOKEN');
      }

      // Logout is idempotent for a refresh token that is validly bound to a
      // known session. A repeated request must not reveal or mutate more state.
      if (existingSession.isRevoked) {
        return;
      }

      // Atomically thu hồi đúng phiên đăng nhập này
      const updatedSession = await RefreshToken.findOneAndUpdate(
        { _id: existingSession._id, isRevoked: false },
        { isRevoked: true, revokedAt: new Date() },
        { session, returnDocument: 'after' }
      );

      if (!updatedSession) {
        return;
      }

      await User.updateOne(
        { _id: user._id },
        { $inc: { authVersion: 1 } },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
};
