// Tác dụng: Cửa ngõ của nghiệp vụ xác thực: gom và xuất lại (re-export) các hàm auth từ các file con
//   (đăng ký/đăng nhập, refresh/đăng xuất, khoá tài khoản/đổi mật khẩu, quên mật khẩu, Google).
//   Controller và test import từ file này nên không cần biết hàm nằm ở file con nào.
import 'reflect-metadata';

export { DUMMY_HASH, UUID_PATTERN, type VerifiedRefreshIdentity, hasValidRefreshIdentity, formatSafeUser } from './auth-shared';
export { registerUser, loginUser } from './register-login';
export { refreshAuthTokens, logoutUser } from './refresh-logout';
export { lockUser, changePassword } from './account-security';
export { hashEmail, hashOtp, generateSecureOtp, acquirePasswordResetReservation, requestPasswordReset, resetPassword } from './password-reset';
export { loginWithGoogle } from './google-login';
