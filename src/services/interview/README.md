# `src/services/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Vòng đời PHIÊN PHỎNG VẤN: luồng Outbox mới (InterviewWorkflowService + InterviewOperationProcessor) và luồng cũ InterviewService (@deprecated, chưa gỡ).

## Các file

| File | Tác dụng |
|---|---|
| [`InterviewOperationProcessor.ts`](InterviewOperationProcessor.ts) | Worker xử lý OperationRecord: GENERATE_QUESTIONS → QuestionSelectionService (ngân hàng câu hỏi; AI chỉ là fallback; ADAPTIVE chỉ chuẩn bị kế hoạch + câu đầu); SUBMIT_ANSWERS → chấm điểm bằng AI; lease/retry/backoff; publish `STATE_CHANGED`. |
| [`provisional-evaluation.ts`](provisional-evaluation.ts) | Tính "điểm sơ bộ" 0 token khi AI chấm điểm thất bại hết lượt thử (C1): độ phủ ý chính từng câu (AnswerAssessor) → điểm 0–10 → điểm tổng bằng cùng công thức với điểm chính thức. |
| [`InterviewService.ts`](InterviewService.ts) | @deprecated – luồng cũ Agenda/State dùng khi client không gửi `Idempotency-Key`. Vẫn cung cấp createSession, history, analytics, getSession (được InterviewController gọi). |
| [`InterviewWorkflowService.ts`](InterviewWorkflowService.ts) | Luồng phỏng vấn hiện hành (ADR 003): trong transaction tạo `OperationRecord` (idempotency theo `Idempotency-Key`, hash request), đặt quota, ghi `OutboxEvent`, CAS theo `expectedVersion`. Export helper `enqueueEvaluation`, `transaction`, `sha256`… dùng chung với ConversationService. |
