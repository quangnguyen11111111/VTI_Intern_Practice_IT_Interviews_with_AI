# `src/services/auth/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tài khoản: đăng ký, đăng nhập, Google, refresh token, đổi/quên mật khẩu, hồ sơ cá nhân.

## Các file

| File | Tác dụng |
|---|---|
| [`AuthService.ts`](AuthService.ts) | Toàn bộ nghiệp vụ auth: bcrypt hash, so sánh constant-time (dummy hash), cấp JWT access/refresh, lưu hash refresh token, refresh rotation + phát hiện reuse (thu hồi cả token family), logout idempotent, khoá user, đổi mật khẩu (tăng credentialVersion), quên mật khẩu bằng OTP (HMAC email/OTP, rate limit), đăng nhập Google. |
| [`GoogleIdentityService.ts`](GoogleIdentityService.ts) | Xác minh Google ID token (Google Identity Services) và ánh xạ sang user. |
| [`ProfileService.ts`](ProfileService.ts) | Nghiệp vụ hồ sơ người dùng & đồng ý CV. |
