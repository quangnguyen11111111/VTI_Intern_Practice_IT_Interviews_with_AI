// Tác dụng: Đăng ký tài khoản và đăng nhập bằng email + mật khẩu (bcrypt, so sánh thời gian cố định,
//   cấp cặp JWT, lưu hash refresh token).
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../../models/user.model';
import RefreshToken from '../../models/refresh-token.model';
import { getEnv } from '../../config/env';
import { generateAuthTokens, getRefreshTokenExpiry, hashToken } from '../../utils/token';
import { AppError } from '../../utils/AppError';
import { AuthResponseData } from '../../types/auth.type';
import { DUMMY_HASH, formatSafeUser } from './auth-shared';

export const registerUser = async (data: {
  email: string;
  password: string;
  fullName: string;
}): Promise<AuthResponseData> => {
  const normalizedEmail = data.email.trim().toLowerCase();

  // Kiểm tra email đã tồn tại hay chưa
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError('Email đã được sử dụng', 409, 'AUTH_EMAIL_ALREADY_EXISTS');
  }

  const env = getEnv();
  const passwordHash = await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS);

  let responseData: AuthResponseData | null = null;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const duplicateUser = await User.findOne({ email: normalizedEmail }).session(session);
      if (duplicateUser) {
        throw new AppError('Email đã được sử dụng', 409, 'AUTH_EMAIL_ALREADY_EXISTS');
      }

      // Đăng ký công khai luôn gán role = CANDIDATE, status = ACTIVE, authVersion = 0, credentialVersion = 0
      const users = await User.create(
        [
          {
            email: normalizedEmail,
            passwordHash,
            fullName: data.fullName.trim(),
            role: 'CANDIDATE',
            status: 'ACTIVE',
            authVersion: 0,
            credentialVersion: 0,
          },
        ],
        { session }
      );
      const createdUser = users[0];

      const safeUser = formatSafeUser(createdUser);
      const tokenData = generateAuthTokens(
        safeUser.id,
        safeUser.role,
        undefined,
        undefined,
        createdUser.credentialVersion ?? 0
      );

      const expiresAt = getRefreshTokenExpiry(tokenData.refreshToken);

      await RefreshToken.create(
        [
          {
            userId: createdUser._id,
            sessionId: tokenData.sessionId,
            tokenHash: hashToken(tokenData.refreshToken),
            jti: tokenData.jti,
            isRevoked: false,
            expiresAt,
          },
        ],
        { session }
      );

      responseData = {
        user: safeUser,
        tokens: {
          accessToken: tokenData.accessToken,
          refreshToken: tokenData.refreshToken,
        },
      };
    });
  } finally {
    await session.endSession();
  }

  if (!responseData) {
    throw new AppError('Đăng ký thất bại', 500, 'INTERNAL_SERVER_ERROR');
  }

  return responseData;
};

export const loginUser = async (data: {
  email: string;
  password: string;
}): Promise<AuthResponseData> => {
  const normalizedEmail = data.email.trim().toLowerCase();

  // Tìm user và chọn chủ động passwordHash
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    // Chạy dummy compare để giảm khác biệt timing khi email không tồn tại
    try {
      await bcrypt.compare(data.password, DUMMY_HASH);
    } catch {
      // Bỏ qua lỗi dummy hash nếu có
    }
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  if (!user.passwordHash) {
    // Google-only accounts must not expose their authentication method.
    try {
      await bcrypt.compare(data.password, DUMMY_HASH);
    } catch {
      // Bỏ qua lỗi dummy hash nếu có
    }
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  const isPasswordMatch = await bcrypt.compare(data.password, user.passwordHash);
  if (!isPasswordMatch) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  if (user.status === 'LOCKED') {
    throw new AppError('Tài khoản đã bị khóa', 403, 'AUTH_ACCOUNT_LOCKED');
  }

  // User không ACTIVE không được phép đăng nhập, dùng chung mã lỗi để không lộ trạng thái
  if (user.status !== 'ACTIVE') {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  let responseData: AuthResponseData | null = null;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // Tăng authVersion để serialize các phiên đăng nhập và kiểm tra ACTIVE
      const freshUser = await User.findOneAndUpdate(
        { _id: user._id, status: 'ACTIVE' },
        { $inc: { authVersion: 1 } },
        { session, returnDocument: 'after' }
      );

      if (!freshUser) {
        const checkUser = await User.findById(user._id).session(session);
        if (checkUser?.status === 'LOCKED') {
          throw new AppError('Tài khoản đã bị khóa', 403, 'AUTH_ACCOUNT_LOCKED');
        }
        throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'AUTH_INVALID_CREDENTIALS');
      }

      const safeUser = formatSafeUser(freshUser);
      const tokenData = generateAuthTokens(
        safeUser.id,
        safeUser.role,
        undefined,
        undefined,
        freshUser.credentialVersion ?? 0
      );

      const expiresAt = getRefreshTokenExpiry(tokenData.refreshToken);

      await RefreshToken.create(
        [
          {
            userId: freshUser._id,
            sessionId: tokenData.sessionId,
            tokenHash: hashToken(tokenData.refreshToken),
            jti: tokenData.jti,
            isRevoked: false,
            expiresAt,
          },
        ],
        { session }
      );

      responseData = {
        user: safeUser,
        tokens: {
          accessToken: tokenData.accessToken,
          refreshToken: tokenData.refreshToken,
        },
      };
    });
  } finally {
    await session.endSession();
  }

  if (!responseData) {
    throw new AppError('Đăng nhập thất bại', 500, 'INTERNAL_SERVER_ERROR');
  }

  return responseData;
};
