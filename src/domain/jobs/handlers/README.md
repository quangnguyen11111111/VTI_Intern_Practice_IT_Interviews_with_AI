# `src/domain/jobs/handlers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các job chạy nền: sinh câu hỏi, chấm điểm (luồng cũ), đề xuất kỹ năng mới (chạy mỗi 24h).

## Các file

| File | Tác dụng |
|---|---|
| [`EvaluateAnswersJobHandler.ts`](EvaluateAnswersJobHandler.ts) | Job `EVALUATE_ANSWERS`: tương tự, uỷ quyền cho OperationProcessor (SUBMIT_ANSWERS) hoặc chấm theo luồng cũ. |
| [`GenerateQuestionJobHandler.ts`](GenerateQuestionJobHandler.ts) | Job `GENERATE_QUESTIONS`: nếu payload có `operationId` → gọi `InterviewOperationProcessor.process` (luồng Outbox); ngược lại chạy luồng cũ qua InterviewContext + AI provider. |
| [`TaxonomyProposalJobHandler.ts`](TaxonomyProposalJobHandler.ts) | Job `TAXONOMY_PROPOSAL_SCAN` (24h): gom `unmappedTerms` từ CV/JD thành SkillNode `PENDING_REVIEW` cho admin duyệt. |
