# `src/repositories/interfaces/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Khai báo (interface) các hàm đọc/ghi dữ liệu. Bản cài đặt ở thư mục cha, gắn qua DI trong config/di.ts.

**Quy ước đặt tên:** `I<TênThựcThể>Repository.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`IAdminMetricsRepository.ts`](IAdminMetricsRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu số liệu thống kê cho trang quản trị. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IApiRateLimitRepository.ts`](IApiRateLimitRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu bộ đếm giới hạn số lần gọi API (rate limit). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IAuditRepository.ts`](IAuditRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu nhật ký kiểm toán (ai đã làm gì, lúc nào). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IBaseRepository.ts`](IBaseRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu các hàm CRUD dùng chung cho mọi repository. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`ICandidateProfileRepository.ts`](ICandidateProfileRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu hồ sơ ứng viên được bóc tách từ CV. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IFitAssessmentRepository.ts`](IFitAssessmentRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu kết quả đánh giá độ phù hợp CV ↔ JD. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IFitPolicyRepository.ts`](IFitPolicyRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu bộ trọng số dùng để chấm độ phù hợp. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IIntakeQuotaRepository.ts`](IIntakeQuotaRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu hạn mức tải JD/CV mỗi ngày. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IInterviewAnalyticsRepository.ts`](IInterviewAnalyticsRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu số liệu thống kê phỏng vấn của người dùng. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IInterviewBlueprintRepository.ts`](IInterviewBlueprintRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu khung cấu trúc buổi phỏng vấn (blueprint). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IInterviewHistoryRepository.ts`](IInterviewHistoryRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu lịch sử các phiên phỏng vấn. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IInterviewQuotaRepository.ts`](IInterviewQuotaRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu hạn mức số phiên phỏng vấn mỗi ngày. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IInterviewRepository.ts`](IInterviewRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu phiên phỏng vấn, câu hỏi và câu trả lời. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IJobRequirementProfileRepository.ts`](IJobRequirementProfileRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu hồ sơ yêu cầu công việc được bóc tách từ JD. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`ILevelRepository.ts`](ILevelRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu cấp độ kinh nghiệm (Fresher, Junior, ...). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IQuestionBankItemRepository.ts`](IQuestionBankItemRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu câu hỏi trong ngân hàng câu hỏi. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IRoleRepository.ts`](IRoleRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu vị trí công việc (Frontend, Backend, Tester, ...). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`ISkillNodeRepository.ts`](ISkillNodeRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu kỹ năng trong cây kỹ năng (taxonomy). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`ISystemPromptRepository.ts`](ISystemPromptRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu system prompt gửi cho AI (có quản lý phiên bản). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`ITechnologyRepository.ts`](ITechnologyRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu công nghệ (React, Node.js, ...). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
| [`IUserRepository.ts`](IUserRepository.ts) | Khai báo (interface) các hàm đọc/ghi dữ liệu tài khoản người dùng. Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts. |
