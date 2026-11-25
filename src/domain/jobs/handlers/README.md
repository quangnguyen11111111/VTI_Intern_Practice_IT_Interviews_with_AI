# `src/domain/jobs/handlers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các job chạy nền: sinh câu hỏi, chấm điểm (luồng cũ), đề xuất kỹ năng mới (chạy mỗi 24h).

## Các file

| File | Tác dụng |
|---|---|
| [`EvaluateAnswersJobHandler.ts`](EvaluateAnswersJobHandler.ts) | Job `EVALUATE_ANSWERS`: nhận `operationId` từ OutboxDispatcher và uỷ quyền cho `InterviewOperationProcessor.process(…, 'SUBMIT_ANSWERS')` (chấm điểm bằng AI). |
| [`GenerateQuestionJobHandler.ts`](GenerateQuestionJobHandler.ts) | Job `GENERATE_QUESTIONS`: nhận `operationId` từ OutboxDispatcher và uỷ quyền cho `InterviewOperationProcessor.process` (ngân hàng câu hỏi + AI dự phòng). |
| [`InterviewInactivityJobHandler.ts`](InterviewInactivityJobHandler.ts) | Job mỗi giờ (M2) đóng các phiên phỏng vấn bỏ dở: PENDING / IN_PROGRESS không hoạt động quá INTERVIEW_INACTIVITY_HOURS (mặc định 24) → ABANDONED (abandonReason INACTIVE). Chỉ log số phiên đã đóng. |
| [`RetentionDryRunJobHandler.ts`](RetentionDryRunJobHandler.ts) | Job hằng ngày (M3) chạy DataRetentionService.runRetentionBatch ở chế độ DRY-RUN: chỉ đếm số phiên đã quá hạn xoá nội dung / xoá hẳn, ghi RetentionRun + log số đếm; KHÔNG xoá gì. |
| [`TaxonomyProposalJobHandler.ts`](TaxonomyProposalJobHandler.ts) | Job `TAXONOMY_PROPOSAL_SCAN` (24h): gom `unmappedTerms` từ CV/JD thành SkillNode `PENDING_REVIEW` cho admin duyệt. |
