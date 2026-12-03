// Tác dụng: Làm mới token (xoay vòng refresh token, phát hiện token cũ bị dùng lại thì thu hồi cả
//   "token family", có 10 giây ân hạn khi trình duyệt chưa nhận được token mới) và đăng xuất idempotent.
import mongoose, { ClientSession } from 'mongoose';
import User from '../../models/user.model';
import RefreshToken, { IRefreshToken } from '../../models/refresh-token.model';
import { generateAuthTokens, getRefreshTokenExpiry, hashToken, verifyRefreshToken } from '../../utils/token';
import { AppError } from '../../utils/AppError';
import { AuthResponseData, JwtTokenPayload } from '../../types/auth.type';
import { hasValidRefreshIdentity, formatSafeUser } from './auth-shared';

/**
 * F-20.1 (phát hiện 1 khi chạy F-20, 03/12/2026): F5 đúng lúc trang đang gọi /auth/refresh thì trình duyệt
 * huỷ phản hồi, nhưng server đã xoay vòng token. Trang mới gửi lại token cũ → trước đây bị coi là
 * đánh cắp → thu hồi cả chuỗi → người dùng bị đăng xuất.
 * Ân hạn: token cũ gửi lại trong REFRESH_REUSE_GRACE_MS kể từ lúc bị xoay vòng, VÀ token kế tiếp chưa
 * từng được dùng → coi là "trình duyệt chưa nhận được token mới", cấp lại token mới (thu hồi token kế tiếp,
 * nên mỗi phiên vẫn chỉ có đúng 1 refresh token còn hiệu lực).
 */
export const REFRESH_REUSE_GRACE_MS = 10_000;

/** Trả token kế tiếp (còn hiệu lực, chưa dùng) nếu token đã thu hồi này còn trong ân hạn; ngược lại null. */
const findGraceSuccessor = async (
  revokedToken: IRefreshToken,
  session: ClientSession
): Promise<IRefreshToken | null> => {
  // Chỉ token bị thu hồi do xoay vòng mới có replacedByJti (đăng xuất / khoá / dùng lại thì không).
  if (!revokedToken.replacedByJti || !revokedToken.revokedAt) return null;
  if (Date.now() - revokedToken.revokedAt.getTime() > REFRESH_REUSE_GRACE_MS) return null;
  // Token kế tiếp đã bị dùng (đã thu hồi) → có hai bên cùng giữ token → không ân hạn.
  return RefreshToken.findOne({
    jti: revokedToken.replacedByJti,
    userId: revokedToken.userId,
    sessionId: revokedToken.sessionId,
    isRevoked: false,
  }).session(session);
};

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

      // Token sẽ bị thu hồi khi cấp token mới: bình thường là token được gửi lên; trong khoảng ân hạn
      // là token kế tiếp mà trình duyệt chưa nhận được (xem findGraceSuccessor).
      let tokenToRetire: IRefreshToken = existingSession;

      const graceSuccessor = existingSession.isRevoked
        ? await findGraceSuccessor(existingSession, session)
        : null;

      if (graceSuccessor) {
        tokenToRetire = graceSuccessor;
      } else if (existingSession.isRevoked) {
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
        { _id: tokenToRetire._id, isRevoked: false },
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

      // Ghi lại "token này bị thay bằng token nào": chỉ token xoay vòng mới có, nên mới được hưởng ân hạn.
      await RefreshToken.updateOne(
        { _id: tokenToRetire._id },
        { replacedByJti: tokenData.jti },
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
