# `src/services/interfaces/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Khai báo interface cho các service (dùng làm token khi inject qua DI).

**Quy ước đặt tên:** `I<TênService>.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`IAdminMetricsService.ts`](IAdminMetricsService.ts) | Khai báo (interface) các hàm của service thống kê cho trang quản trị. Dùng làm token để inject qua DI. |
| [`IAdminUserService.ts`](IAdminUserService.ts) | Khai báo (interface) các hàm của service quản lý người dùng (admin: xem, khoá, mở khoá). Dùng làm token để inject qua DI. |
| [`IAuditService.ts`](IAuditService.ts) | Khai báo (interface) các hàm của service ghi nhật ký kiểm toán. Dùng làm token để inject qua DI. |
| [`IIntakeQuotaService.ts`](IIntakeQuotaService.ts) | Khai báo (interface) các hàm của service hạn mức tải JD/CV mỗi ngày. Dùng làm token để inject qua DI. |
| [`IInterviewBlueprintService.ts`](IInterviewBlueprintService.ts) | Khai báo (interface) các hàm của service quản lý khung cấu trúc buổi phỏng vấn (blueprint). Dùng làm token để inject qua DI. |
| [`IInterviewQuotaService.ts`](IInterviewQuotaService.ts) | Khai báo (interface) các hàm của service hạn mức số phiên phỏng vấn mỗi ngày. Dùng làm token để inject qua DI. |
| [`ILevelService.ts`](ILevelService.ts) | Khai báo (interface) các hàm của service quản lý cấp độ kinh nghiệm. Dùng làm token để inject qua DI. |
| [`IQuestionAuthoringService.ts`](IQuestionAuthoringService.ts) | Khai báo (interface) các hàm của service soạn nháp câu hỏi bằng AI cho ngân hàng câu hỏi. Dùng làm token để inject qua DI. |
| [`IQuestionBankAdminService.ts`](IQuestionBankAdminService.ts) | Khai báo (interface) các hàm của service thêm/sửa/xoá/duyệt câu hỏi trong ngân hàng câu hỏi. Dùng làm token để inject qua DI. |
| [`IQuestionReviewService.ts`](IQuestionReviewService.ts) | Khai báo (interface) các hàm của service nhờ AI rà soát chất lượng câu hỏi. Dùng làm token để inject qua DI. |
| [`IRoleService.ts`](IRoleService.ts) | Khai báo (interface) các hàm của service quản lý vị trí công việc. Dùng làm token để inject qua DI. |
| [`ISkillNodeService.ts`](ISkillNodeService.ts) | Khai báo (interface) các hàm của service quản lý cây kỹ năng. Dùng làm token để inject qua DI. |
| [`ISystemPromptService.ts`](ISystemPromptService.ts) | Khai báo (interface) các hàm của service quản lý system prompt cho AI. Dùng làm token để inject qua DI. |
| [`ITechnologyService.ts`](ITechnologyService.ts) | Khai báo (interface) các hàm của service quản lý danh mục công nghệ. Dùng làm token để inject qua DI. |
