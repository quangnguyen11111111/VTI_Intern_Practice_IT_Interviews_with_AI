# `client/src/auth/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phiên đăng nhập phía trình duyệt: gọi API có tự refresh token (apiClient), lưu token, store người dùng, chặn trang theo vai trò, Google Sign-In.

## Các file

| File | Tác dụng |
|---|---|
| [`apiClient.ts`](apiClient.ts) | HTTP client dựa trên `fetch`: ghép `VITE_API_URL` + `/api/v1`, gắn Bearer token, tự refresh khi 401 (gộp request refresh đồng thời), parse lỗi `{message, code, fieldErrors}` (message dịch theo code và ngôn ngữ giao diện, F-13); hàm login/register/google/logout/password/profile. |
| [`AuthBootstrap.tsx`](AuthBootstrap.tsx) | Khôi phục phiên khi tải trang (gọi refresh nếu tab đang có phiên; refresh token ở cookie HttpOnly). |
| [`authStore.ts`](authStore.ts) | Zustand store `useAuthStore` (user, bootstrapStatus) + `authBridge` cho code ngoài React. |
| [`googleIdentity.ts`](googleIdentity.ts) | Tải script Google Identity Services và khởi tạo. |
| [`ProtectedRoute.tsx`](ProtectedRoute.tsx) | `ProtectedRoute` (kiểm tra đăng nhập + `allowedRoles`) và `GuestRoute`. |
| [`routePolicy.ts`](routePolicy.ts) | `roleLanding` (ADMIN → `/`, khác → `/setup`), `canAccess`. |
| [`schemas.ts`](schemas.ts) | Schema zod kiểm tra form đăng nhập, đăng ký, đổi mật khẩu (email, độ mạnh mật khẩu). Message là key từ điển `validation.*` (F-13), nơi hiển thị dịch bằng `tKey()`. |
| [`session.ts`](session.ts) | Access token chỉ giữ trong bộ nhớ; refresh token nằm trong cookie HttpOnly do server đặt (M7), JavaScript không đọc được. `sessionStorage` chỉ giữ CỜ "tab này đang đăng nhập" (key `ME_ai_session`). |
| [`types.ts`](types.ts) | Kiểu dữ liệu đăng nhập dùng chung: vai trò, trạng thái, thông tin người dùng, cặp token. |
| [`apiClient.test.ts`](apiClient.test.ts) | Kiểm thử apiClient: gắn token, tự refresh khi 401, xử lý lỗi. |
| [`authStore.test.ts`](authStore.test.ts) | Kiểm thử store đăng nhập (zustand). |
| [`googleIdentity.test.ts`](googleIdentity.test.ts) | Kiểm thử việc tải script Google Identity. |
| [`ProtectedRoute.test.tsx`](ProtectedRoute.test.tsx) | Kiểm thử chặn trang theo trạng thái đăng nhập và vai trò. |
| [`schemas.test.ts`](schemas.test.ts) | Kiểm thử schema form đăng nhập / đăng ký. |
