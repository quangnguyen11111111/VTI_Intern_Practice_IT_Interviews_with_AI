# `src/services/auth/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tài khoản: đăng ký, đăng nhập, Google, refresh token, đổi/quên mật khẩu, hồ sơ cá nhân.

## Các file

| File | Tác dụng |
|---|---|
| [`account-deletion.ts`](account-deletion.ts) | Xoá tài khoản theo yêu cầu của chính người dùng (M3): xác nhận lại danh tính, rồi xoá hẳn trong MỘT transaction mọi dữ liệu gắn với người đó (CV, JD, Fit, CV theo JD, phiên phỏng vấn, hạn mức, token) và tài khoản. |
| [`account-security.ts`](account-security.ts) | Admin khoá tài khoản (có audit log) và người dùng đổi mật khẩu (tăng credentialVersion để vô hiệu token cũ). |
| [`auth-shared.ts`](auth-shared.ts) | Hằng số và hàm dùng chung cho các file auth: hash giả để so sánh thời gian cố định, kiểm tra định danh refresh token, chuyển user sang dạng an toàn để trả về client. |
| [`AuthService.ts`](AuthService.ts) | Cửa ngõ của nghiệp vụ xác thực: gom và xuất lại (re-export) các hàm auth từ các file con (đăng ký/đăng nhập, refresh/đăng xuất, khoá tài khoản/đổi mật khẩu, quên mật khẩu, Google). Controller và test import từ file này nên không cần biết hàm nằm ở file con nào. |
| [`google-login.ts`](google-login.ts) | Đăng nhập bằng Google: xác minh ID token, tạo hoặc liên kết tài khoản, cấp cặp JWT. |
| [`GoogleIdentityService.ts`](GoogleIdentityService.ts) | Xác minh Google ID token (Google Identity Services) và ánh xạ sang user. |
| [`password-reset.ts`](password-reset.ts) | Quên mật khẩu bằng OTP qua email: băm HMAC email/OTP, giữ chỗ chống spam, gửi OTP, đặt lại mật khẩu. |
| [`ProfileService.ts`](ProfileService.ts) | Nghiệp vụ hồ sơ người dùng & đồng ý CV. |
| [`refresh-logout.ts`](refresh-logout.ts) | Làm mới token (xoay vòng refresh token, phát hiện token cũ bị dùng lại thì thu hồi cả "token family", 10 giây ân hạn khi trình duyệt chưa nhận token mới) và đăng xuất idempotent. |
| [`register-login.ts`](register-login.ts) | Đăng ký tài khoản và đăng nhập bằng email + mật khẩu (bcrypt, so sánh thời gian cố định, cấp cặp JWT, lưu hash refresh token). |
