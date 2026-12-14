# `src/routes/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Khai báo đường dẫn API (URL) và gắn chuỗi middleware + controller cho từng URL. Tất cả nằm dưới tiền tố /api/v1.

**Quy ước đặt tên:** `ten-nhom.route.ts`; các route quản trị bắt đầu bằng `admin-`.

## Các file

| File | Tác dụng |
|---|---|
| [`admin-avatar-server.route.ts`](admin-avatar-server.route.ts) | Khai báo API admin bật/tắt máy GPU L4 người phỏng vấn ảo (/api/v1/admin/avatar-server, AVATAR-1). Các endpoint: GET / (trạng thái) · POST /start · POST /stop |
| [`admin-fit-policy.route.ts`](admin-fit-policy.route.ts) | Khai báo API admin bộ trọng số Fit (/api/v1/admin/fit-policy). Các endpoint: GET / · GET /:id · POST / · PATCH /:id · POST /:id/publish |
| [`admin-interview-blueprint.route.ts`](admin-interview-blueprint.route.ts) | Khai báo API admin blueprint phỏng vấn (/api/v1/admin/blueprints). Các endpoint: GET / · GET /:id · POST / · PUT /:id · POST /:id/publish · POST /:id/archive |
| [`admin-metrics.route.ts`](admin-metrics.route.ts) | Khai báo API admin số liệu thống kê (/api/v1/admin). Các endpoint: GET /metrics |
| [`admin-project-map.route.ts`](admin-project-map.route.ts) | Khai báo API admin sơ đồ luồng chức năng (/api/v1/admin/project-map). Các endpoint: GET / |
| [`admin-question-bank.route.ts`](admin-question-bank.route.ts) | Khai báo API admin ngân hàng câu hỏi (/api/v1/admin/question-bank). Các endpoint: GET / · GET /:id · POST / · POST /ai-draft · PUT /:id · POST /:id/review · POST /:id/publish · POST /:id/retire |
| [`admin-skill-node.route.ts`](admin-skill-node.route.ts) | Khai báo API admin cây kỹ năng (/api/v1/admin/skill-nodes). Các endpoint: GET / · GET /:id · PUT /:id · POST /:id/approve |
| [`admin-system-prompt.route.ts`](admin-system-prompt.route.ts) | Khai báo API admin system prompt (/api/v1/admin/prompts). Các endpoint: POST / · GET / · GET /:id · POST /:id/publish · POST /:id/rollback |
| [`admin-user.route.ts`](admin-user.route.ts) | Khai báo API admin quản lý người dùng (/api/v1/admin). Các endpoint: GET /users · PATCH /users/:id/lock · PATCH /users/:id/unlock |
| [`auth.route.ts`](auth.route.ts) | Khai báo API đăng ký, đăng nhập, Google, refresh, đổi/quên mật khẩu (/api/v1/auth). Các endpoint: POST /register · POST /login · POST /google · POST /refresh · POST /logout · PATCH /users/:id/lock · PATCH /lock/:id · PATCH /password · POST /password/forgot · POST /password/reset |
| [`fit.route.ts`](fit.route.ts) | Khai báo API đánh giá độ phù hợp CV ↔ JD và CV theo JD (/api/v1/fit-assessments). Các endpoint: POST / · GET /tailored-cvs · GET /:id · POST /:id/acknowledge · GET /:id/compare · POST /:id/confirmations · GET /:id/tailored-cv · PUT /:id/tailored-cv · POST /:id/rewrite-suggestions |
| [`index.ts`](index.ts) | Gom tất cả router con và gắn vào tiền tố /api/v1. |
| [`intake.route.ts`](intake.route.ts) | Khai báo API tải và quản lý JD/CV (/api/v1/intake). Các endpoint: POST /jd · POST /cv · GET /candidate-profiles · PATCH /candidate-profiles/:id · DELETE /candidate-profiles/:id · GET /job-profiles · PATCH /job-profiles/:id · DELETE /job-profiles/:id |
| [`interview.route.ts`](interview.route.ts) | Khai báo API phỏng vấn: tạo phiên, SSE, hội thoại theo lượt, giọng nói, lịch sử, thống kê (/api/v1/interviews). Các endpoint: POST / · POST /generate-from-jd · GET /analytics · GET /setup-suggestion · GET /history · GET /:id · GET /:id/stream · POST /:id/generate · POST /:id/progress · POST /:id/turns · POST /:id/transcribe · POST /:id/submit |
| [`level.route.ts`](level.route.ts) | Khai báo API danh mục cấp độ (/api/v1/levels). Các endpoint: GET / · GET /:id · POST / · PUT /:id · DELETE /:id |
| [`profile.route.ts`](profile.route.ts) | Khai báo API hồ sơ cá nhân (/api/v1/profile). Các endpoint: GET / · PATCH / · POST /cv-consent |
| [`role.route.ts`](role.route.ts) | Khai báo API danh mục vị trí công việc (/api/v1/roles). Các endpoint: GET / · GET /:id · POST / · PUT /:id · DELETE /:id |
| [`technology.route.ts`](technology.route.ts) | Khai báo API danh mục công nghệ (/api/v1/technologies). Các endpoint: GET / · GET /:id · POST / · PUT /:id · DELETE /:id |
