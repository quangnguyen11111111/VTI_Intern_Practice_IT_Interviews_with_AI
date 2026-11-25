# `src/utils/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Hàm tiện ích dùng chung: lỗi AppError, JWT, che dữ liệu, bọc controller async.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`parsers/`](parsers/README.md) | Đọc nội dung file PDF/DOCX (chạy trong tiến trình cô lập, có giới hạn thời gian). |

## Các file

| File | Tác dụng |
|---|---|
| [`AppError.ts`](AppError.ts) | Lớp lỗi ứng dụng (message, statusCode, code). |
| [`catch-async.ts`](catch-async.ts) | Bọc handler async, chuyển lỗi sang `next`. |
| [`PromptTemplate.ts`](PromptTemplate.ts) | Thay biến `{{name}}` trong template. |
| [`redaction.ts`](redaction.ts) | Hàm che dữ liệu nhạy cảm khi log. |
| [`refresh-cookie.ts`](refresh-cookie.ts) | Chuyển refresh token qua cookie HttpOnly (M7): trình duyệt gửi header `X-Refresh-Transport: cookie` thì server đặt token vào cookie (JS không đọc được) và bỏ token khỏi body; refresh/logout đọc lại từ cookie. |
| [`token.ts`](token.ts) | JWT HS256: `generateAuthTokens` (access + refresh có jti/sessionId/credentialVersion), verify access/refresh, `hashToken` (sha256). |
