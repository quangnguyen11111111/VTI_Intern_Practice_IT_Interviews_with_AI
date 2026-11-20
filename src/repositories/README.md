# `src/repositories/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Đọc/ghi MongoDB. Service chỉ làm việc với interface, không gọi model trực tiếp.

**Quy ước đặt tên:** `ten-thuc-the.repository.ts`; interface để trong `interfaces/`.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`interfaces/`](interfaces/README.md) | Khai báo (interface) các hàm đọc/ghi dữ liệu. Bản cài đặt ở thư mục cha, gắn qua DI trong config/di.ts. |

## Các file

| File | Tác dụng |
|---|---|
| [`admin-metrics.repository.ts`](admin-metrics.repository.ts) | Aggregate thống kê user (snapshot) và interview (lọc createdAt [from,to)). |
| [`api-rate-limit.repository.ts`](api-rate-limit.repository.ts) | Consume rate limit nguyên tử bằng upsert + unique key. |
| [`audit.repository.ts`](audit.repository.ts) | Đọc/ghi MongoDB cho nhật ký kiểm toán (ai đã làm gì, lúc nào) (cài đặt của interface tương ứng trong repositories/interfaces/). |
| [`base.repository.ts`](base.repository.ts) | Repository dùng chung: các hàm tìm, đếm, tạo, sửa, xoá mềm cho mọi bảng. |
| [`candidate-profile.repository.ts`](candidate-profile.repository.ts) | CandidateProfile: tìm theo user+hash (cache), list active, xoá, aggregate unmappedTerms; populate tên SkillNode. |
| [`fit-assessment.repository.ts`](fit-assessment.repository.ts) | FitAssessment: theo inputsHash (cache), findOwned, latest cho JD, xoá cascade theo profile. |
| [`fit-policy.repository.ts`](fit-policy.repository.ts) | Đọc/ghi MongoDB cho bộ trọng số dùng để chấm độ phù hợp (cài đặt của interface tương ứng trong repositories/interfaces/). |
| [`intake-quota.repository.ts`](intake-quota.repository.ts) | Quota intake theo user/ngày: reserve/commit/release nguyên tử, xử lý race tạo document. |
| [`interview-blueprint.repository.ts`](interview-blueprint.repository.ts) | Đọc/ghi MongoDB cho blueprint phỏng vấn (tìm bản đã công bố theo vị trí + cấp độ). |
| [`interview-quota.repository.ts`](interview-quota.repository.ts) | Như trên cho quota phỏng vấn. |
| [`interview.repository.ts`](interview.repository.ts) | Repository chính cho InterviewSession/Question/Submission/EvaluationResult. `forOwner(userId)` ép phạm vi chủ sở hữu; history (lọc/sort/phân trang), analytics (aggregate), update có optimistic locking theo version. Đăng ký cho 3 token: IInterviewRepository, IInterviewHistoryRepository, IInterviewAnalyticsRepository. |
| [`job-requirement-profile.repository.ts`](job-requirement-profile.repository.ts) | Tương tự cho JobRequirementProfile. |
| [`level.repository.ts`](level.repository.ts) | Đọc/ghi MongoDB cho cấp độ kinh nghiệm (Fresher, Junior, ...) (cài đặt của interface tương ứng trong repositories/interfaces/). |
| [`question-bank-item.repository.ts`](question-bank-item.repository.ts) | Đọc/ghi MongoDB cho ngân hàng câu hỏi (tìm theo mã, trạng thái; lấy câu đã công bố để chọn cho phiên). |
| [`role.repository.ts`](role.repository.ts) | Đọc/ghi MongoDB cho vị trí công việc (Frontend, Backend, Tester, ...) (cài đặt của interface tương ứng trong repositories/interfaces/). |
| [`skill-node.repository.ts`](skill-node.repository.ts) | Đọc/ghi MongoDB cho cây kỹ năng (kỹ năng đang dùng, tìm theo bí danh, kỹ năng chờ duyệt). |
| [`system-prompt.repository.ts`](system-prompt.repository.ts) | Version hoá system prompt: draft, publish, archive bản publish cũ, rollback, next version. |
| [`technology.repository.ts`](technology.repository.ts) | Đọc/ghi MongoDB cho công nghệ (React, Node.js, ...) (cài đặt của interface tương ứng trong repositories/interfaces/). |
| [`user.repository.ts`](user.repository.ts) | User: truy vấn danh sách admin (lọc/phân trang). |
