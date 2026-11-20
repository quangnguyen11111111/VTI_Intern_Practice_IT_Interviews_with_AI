# `src/services/question/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Quản trị ngân hàng câu hỏi (thêm/sửa/duyệt, AI soạn nháp, AI rà soát) và blueprint phỏng vấn.

## Các file

| File | Tác dụng |
|---|---|
| [`InterviewBlueprintService.ts`](InterviewBlueprintService.ts) | Service nghiệp vụ interview-blueprint (getAllBlueprints, getBlueprintById, createBlueprint, updateBlueprint, publishBlueprint, archiveBlueprint). |
| [`QuestionAuthoringService.ts`](QuestionAuthoringService.ts) | `draftWithAI`: AI soạn nháp câu hỏi + followUps. |
| [`QuestionBankAdminService.ts`](QuestionBankAdminService.ts) | CRUD/publish/retire câu hỏi ngân hàng; câu PUBLISHED phải có ≥ 2 followUps. |
| [`QuestionReviewService.ts`](QuestionReviewService.ts) | Kiểm duyệt nháp theo 5 tiêu chí (SCOPE, SKILL_ALIGNMENT, CLARITY, KEY_POINTS_WEIGHT, DUPLICATE). |
