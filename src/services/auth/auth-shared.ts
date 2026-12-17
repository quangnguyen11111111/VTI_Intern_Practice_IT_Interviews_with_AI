// Tác dụng: Hằng số và hàm dùng chung cho các file auth: hash giả để so sánh thời gian cố định, kiểm
//   tra định danh refresh token, chuyển user sang dạng an toàn để trả về client.
import mongoose from 'mongoose';
import { IUser } from '../../models/user.model';
import { SafeUser, JwtTokenPayload } from '../../types/auth.type';

// Precomputed dummy bcrypt hash (cost 12) for constant-time comparison when email is not found
export const DUMMY_HASH = '$2a$12$K1r6fQ9Z2yD0kX4J8nC1Ou9z9qK8jH7gF5d4s3a2P1o0I9u8Y7t6e';
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type VerifiedRefreshIdentity = JwtTokenPayload & {
  jti: string;
  sessionId: string;
};

export const hasValidRefreshIdentity = (
  payload: JwtTokenPayload
): payload is VerifiedRefreshIdentity => {
  return (
    mongoose.isObjectIdOrHexString(payload.sub) &&
    typeof payload.jti === 'string' &&
    UUID_PATTERN.test(payload.jti) &&
    typeof payload.sessionId === 'string' &&
    UUID_PATTERN.test(payload.sessionId)
  );
};

export const formatSafeUser = (user: IUser): SafeUser => {
  return {
    id: user._id.toString(),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl ?? null,
    // Client giữ user này trong authStore sau đăng nhập / làm mới phiên; thiếu trường này thì ô đồng ý ở bước tải CV trống lại.
    cvConsentAt: user.cvConsentAt ?? null,
    createdAt: user.createdAt,
  };
};
