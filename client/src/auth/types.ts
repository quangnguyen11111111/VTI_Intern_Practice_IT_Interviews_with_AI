// Tác dụng: Kiểu dữ liệu đăng nhập dùng chung: vai trò, trạng thái, thông tin người dùng, cặp token.
import { getLanguage } from '../i18n/languageStore';
import { translate } from '../i18n/translate';

export type Role = 'CANDIDATE' | 'INTERVIEWER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';
export type UserLevel = 'FRESHER' | 'JUNIOR' | 'MIDDLE' | 'SENIOR' | 'LEAD' | 'MANAGER';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: UserStatus;
  avatarUrl?: string | null;
  currentLevel?: UserLevel | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  bio?: string | null;
  cvConsentAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthTokens {
  accessToken: string;
  // M7: tu server dat cookie HttpOnly nen trinh duyet khong nhan duoc truong nay (chi client khong phai trinh duyet).
  refreshToken?: string;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface ApiError {
  /** Thông báo để hiển thị, đã dịch theo `code` và ngôn ngữ giao diện (F-13). */
  message: string;
  /** Message gốc server trả (tiếng Việt), giữ lại để dịch lại theo ngôn ngữ khác nếu cần. */
  serverMessage?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  status?: number;
}

export const toApiError = (error: unknown): ApiError => {
  if (
    error !== null &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error as ApiError;
  }

  return { message: translate(getLanguage(), 'common.unknownError') };
};
