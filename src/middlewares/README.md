# `src/middlewares/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các bước kiểm tra chạy TRƯỚC controller: đăng nhập, phân quyền, sở hữu dữ liệu, kiểm tra dữ liệu gửi lên, giới hạn tần suất, hạn mức, upload file, xử lý lỗi.

**Quy ước đặt tên:** `ten.middleware.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`auth.middleware.ts`](auth.middleware.ts) | `authenticate` (Bearer JWT → verify → load User → kiểm tra status ACTIVE/LOCKED và `credentialVersion`), `authorize(...roles)`, `requireAdmin`; re-export `requireOwnership`. |
| [`content-type.middleware.ts`](content-type.middleware.ts) | `enforceContentType`: từ chối body có Content-Type không cho phép (chỉ JSON, urlencoded, multipart). |
| [`error.middleware.ts`](error.middleware.ts) | `globalErrorHandler`: chuẩn hoá AppError/ZodError/Multer… thành JSON `{success:false, message, code}`. |
| [`http-logger.middleware.ts`](http-logger.middleware.ts) | Log HTTP, chuẩn hoá path (ID → `:parameter`), không log query. |
| [`intake-quota.middleware.ts`](intake-quota.middleware.ts) | Quota ngày cho upload JD/CV (saga reserve/commit/release), gắn ở POST /intake/jd và POST /intake/cv (routes/intake.route.ts). Trả 429 INTAKE_QUOTA_EXCEEDED khi hết lượt. |
| [`interview-quota.middleware.ts`](interview-quota.middleware.ts) | Quota ngày cho tạo/generate phiên phỏng vấn theo saga reserve → commit/release (khoá idempotency). |
| [`ownership.middleware.ts`](ownership.middleware.ts) | `requireOwnership(resolver, options)`: resolver phía server trả ownerId; không khớp user → 404/403; gắn resource vào `req`. |
| [`rate-limit.middleware.ts`](rate-limit.middleware.ts) | `RateLimitMiddleware.create({keyPrefix, limit, windowMs, keyGenerator})`: rate limit cửa sổ cố định lưu Mongo (ApiRateLimitRepository). |
| [`request-context.middleware.ts`](request-context.middleware.ts) | Gán requestId cho mỗi request. |
| [`upload.middleware.ts`](upload.middleware.ts) | Multer memory storage cho `jdFile`/`cvFile` (PDF/DOCX, `verifyDocumentSignature` kiểm magic bytes) và `audioUploadSingle` cho ghi âm (P4-21, lọc mimetype; magic bytes kiểm ở TranscriptionService). |
| [`validate.middleware.ts`](validate.middleware.ts) | `validate(schema)`: validate body/query/params bằng zod. |
