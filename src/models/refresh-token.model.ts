// Tác dụng: Bảng refresh token (chỉ lưu bản băm sha256), dùng để xoay vòng và thu hồi phiên đăng nhập.
import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRefreshToken extends Document {
  userId: Types.ObjectId;
  sessionId: string;
  tokenHash: string;
  jti: string;
  isRevoked: boolean;
  expiresAt: Date;
  revokedAt?: Date;
  /** jti của token thay thế, chỉ có khi token này bị thu hồi do XOAY VÒNG (không có khi đăng xuất / khoá / dùng lại). */
  replacedByJti?: string;
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    jti: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    revokedAt: {
      type: Date,
    },
    replacedByJti: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

refreshTokenSchema.index({ userId: 1, isRevoked: 1 });
refreshTokenSchema.index({ sessionId: 1, isRevoked: 1 });
refreshTokenSchema.index(
  { userId: 1, sessionId: 1 },
  { unique: true, partialFilterExpression: { isRevoked: false } }
);

const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', refreshTokenSchema);

export default RefreshToken;
