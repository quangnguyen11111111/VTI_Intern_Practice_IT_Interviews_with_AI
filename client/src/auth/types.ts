// Tác dụng: Kiểu dữ liệu đăng nhập dùng chung: vai trò, trạng thái, thông tin người dùng, cặp token.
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
  message: string;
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

  return { message: 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.' };
};
