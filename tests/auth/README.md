# `tests/auth/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test đăng nhập, phân quyền, Google, quên mật khẩu, hồ sơ.

## Các file

| File | Tác dụng |
|---|---|
| [`account-deletion.integration.test.ts`](account-deletion.integration.test.ts) | Kiểm thử M3 xoá tài khoản (DELETE /api/v1/profile): phải xác nhận lại (mật khẩu hoặc cụm xác nhận), xoá hết dữ liệu của đúng người đó ở mọi collection, không đụng dữ liệu của người khác, token cũ hết dùng được. |
| [`auth-edge-cases.integration.test.ts`](auth-edge-cases.integration.test.ts) | Kiểm thử các trường hợp biên của đăng nhập: refresh/logout sai, phân quyền chặn mặc định. |
| [`auth.integration.test.ts`](auth.integration.test.ts) | Kiểm thử đăng ký, đăng nhập, refresh token, đăng xuất. |
| [`authorization.integration.test.ts`](authorization.integration.test.ts) | Kiểm thử phân quyền theo vai trò và quyền sở hữu dữ liệu. |
| [`google-auth.integration.test.ts`](google-auth.integration.test.ts) | Kiểm thử đăng nhập bằng Google qua API. |
| [`google-identity.unit.test.ts`](google-identity.unit.test.ts) | Kiểm thử xác minh token Google. |
| [`openapi-auth-profile.contract.test.ts`](openapi-auth-profile.contract.test.ts) | Kiểm thử tài liệu OpenAPI của auth/profile khớp với code. |
| [`password-recovery.integration.test.ts`](password-recovery.integration.test.ts) | Kiểm thử quên mật khẩu bằng OTP email. |
| [`refresh-cookie.integration.test.ts`](refresh-cookie.integration.test.ts) | Kiểm thử M7 refresh token qua cookie HttpOnly: có header `X-Refresh-Transport: cookie` thì token nằm trong cookie (không có trong body), refresh / logout đọc cookie; không có header thì cookie bị bỏ qua (chống CSRF) và luồng body cũ giữ nguyên. |
| [`profile.integration.test.ts`](profile.integration.test.ts) | Kiểm thử API hồ sơ cá nhân. |
