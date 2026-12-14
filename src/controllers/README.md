# `src/controllers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Nhận request HTTP, gọi service tương ứng, trả JSON. Không chứa nghiệp vụ.

**Quy ước đặt tên:** `ten-nhom.controller.ts`, trùng tên với file route (ví dụ `fit.route.ts` ↔ `fit.controller.ts`).

## Các file

| File | Tác dụng |
|---|---|
| [`admin-avatar-server.controller.ts`](admin-avatar-server.controller.ts) | Nhận request API admin bật/tắt máy GPU L4 người phỏng vấn ảo (/admin/avatar-server) và trả JSON. Logic ở services/avatar/vm/AvatarVmService.ts. |
| [`admin-fit-policy.controller.ts`](admin-fit-policy.controller.ts) | Nhận request API admin bộ trọng số Fit: xem, tạo, sửa, công bố (publish) phiên bản mới. |
| [`admin-interview-blueprint.controller.ts`](admin-interview-blueprint.controller.ts) | Nhận request API admin quản lý blueprint phỏng vấn (xem, tạo, sửa) và gọi InterviewBlueprintService. |
| [`admin-metrics.controller.ts`](admin-metrics.controller.ts) | Nhận request API admin xem số liệu thống kê (người dùng, phiên phỏng vấn, AI) và trả JSON. |
| [`admin-project-map.controller.ts`](admin-project-map.controller.ts) | Nhận request API admin xem sơ đồ luồng chức năng của dự án và trả JSON. |
| [`admin-question-bank.controller.ts`](admin-question-bank.controller.ts) | Nhận request API admin ngân hàng câu hỏi: thêm/sửa/duyệt câu hỏi, nhờ AI soạn nháp và rà soát. |
| [`admin-skill-node.controller.ts`](admin-skill-node.controller.ts) | Nhận request API admin cây kỹ năng: xem danh sách, sửa, duyệt kỹ năng do hệ thống đề xuất. |
| [`admin-system-prompt.controller.ts`](admin-system-prompt.controller.ts) | Nhận request API admin quản lý system prompt cho AI (tạo phiên bản, kích hoạt, xem). |
| [`admin-user.controller.ts`](admin-user.controller.ts) | Nhận request API admin quản lý người dùng: xem danh sách, khoá, mở khoá tài khoản. |
| [`auth.controller.ts`](auth.controller.ts) | Handler đăng ký, đăng nhập, Google, đổi/quên/đặt lại mật khẩu, refresh, logout, khoá user. |
| [`fit.controller.ts`](fit.controller.ts) | Tạo/xem FitAssessment, acknowledge, compare, confirmations, tailored CV (GET/PUT, list), rewrite suggestions. |
| [`intake.controller.ts`](intake.controller.ts) | Upload JD/CV → DocumentExtractionService; list/patch/delete profile (patch tạo `sourceHash` mới để tránh cache Fit cũ; delete cascade FitAssessment). |
| [`interview.controller.ts`](interview.controller.ts) | Controller phỏng vấn: create, generate-from-jd, setup-suggestion, history, analytics, get, SSE stream (subscribe `STATE_CHANGED`), generate/submit/progress (có `Idempotency-Key` → InterviewWorkflowService, không có → InterviewService cũ), turns (ConversationService). |
| [`level.controller.ts`](level.controller.ts) | Nhận request API danh mục cấp độ kinh nghiệm (xem; admin thêm/sửa/xoá). |
| [`profile.controller.ts`](profile.controller.ts) | Xem/sửa hồ sơ, đặt đồng ý xử lý CV (cv-consent). |
| [`role.controller.ts`](role.controller.ts) | Nhận request API danh mục vị trí công việc (xem; admin thêm/sửa/xoá). |
| [`avatar.controller.ts`](avatar.controller.ts) | `/interviews/:id/avatar/*` (người phỏng vấn ảo, CALL-1 C3): GET status, POST/DELETE session (SDP), POST speak (đọc câu hiện tại), POST interrupt, POST nod (gật đầu khi ứng viên ngừng ý, C5b; lỗi trả `nodded:false`). Gọi AvatarService; không đổi trạng thái phiên phỏng vấn. |
| [`speech.controller.ts`](speech.controller.ts) | `POST /interviews/:id/transcribe`: gọi TranscriptionService, trả bản chữ; không đổi trạng thái phiên. |
| [`technology.controller.ts`](technology.controller.ts) | Nhận request API danh mục công nghệ (xem; admin thêm/sửa/xoá). |
