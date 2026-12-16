# `src/services/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Vòng đời PHIÊN PHỎNG VẤN: luồng Outbox mới (InterviewWorkflowService + InterviewOperationProcessor) và luồng cũ InterviewService (@deprecated, chưa gỡ).

## Các file

| File | Tác dụng |
|---|---|
| [`InterviewAbandonmentService.ts`](InterviewAbandonmentService.ts) | Bỏ dở / kết thúc sớm phiên phỏng vấn (M2): người dùng bấm "Bỏ phiên" → ABANDONED; phiên hội thoại đã trả lời ≥ 2 câu chính có thể "Kết thúc sớm" và chấm phần đã trả lời; job quét phiên quá lâu không hoạt động → ABANDONED. |
| [`InterviewOperationProcessor.ts`](InterviewOperationProcessor.ts) | Worker xử lý OperationRecord: GENERATE_QUESTIONS → QuestionSelectionService (ngân hàng câu hỏi; AI chỉ là fallback; ADAPTIVE chỉ chuẩn bị kế hoạch + câu đầu); SUBMIT_ANSWERS → chấm điểm bằng AI; lease/retry/backoff; publish `STATE_CHANGED`. |
| [`practice-topics.ts`](practice-topics.ts) | "Luyện chủ đề này" (4.4): từ phiên đã chấm xong, tìm kỹ năng làm kém (điểm TB các câu trong kho gắn kỹ năng < 6), đếm câu còn trong kho, gợi ý chủ đề gần khi không đủ câu. |
| [`evaluation-cache.ts`](evaluation-cache.ts) | Bộ đệm kết quả AI chấm điểm (SCORE-1, ADR 006): khoá sha256 theo nội dung chấm (không có id câu), đọc trước khi gọi AI, ghi sau khi kết quả hợp lệ; lỗi bộ đệm không làm hỏng việc chấm. |
| [`score-cross-check.ts`](score-cross-check.ts) | Kiểm chéo điểm AI từng câu với độ phủ ý chính 0 token (SCORE-1, ADR 006): lệch mạnh → cờ "nên xem lại", không đổi điểm; đếm cờ cả buổi cho log. |
| [`learning-path.ts`](learning-path.ts) | Lộ trình học sau buổi phỏng vấn, 0 token (P5-2 + P5-3): hợp nhất kỹ năng làm kém trong buổi (điểm từng câu + ý chính còn thiếu / nói sai) với kế hoạch học của báo cáo Fit. |
| [`provisional-evaluation.ts`](provisional-evaluation.ts) | Tính "điểm sơ bộ" 0 token khi AI chấm điểm thất bại hết lượt thử (C1): độ phủ ý chính từng câu (AnswerAssessor) → điểm 0–10 → điểm tổng bằng cùng công thức với điểm chính thức. |
| [`InterviewService.ts`](InterviewService.ts) | Các thao tác phiên phỏng vấn không cần Outbox: tạo phiên (kiểm cổng báo cáo Fit, danh mục role/level/technology), tạo phiên từ file JD, xem phiên, lịch sử, thống kê. |
| [`InterviewWorkflowService.ts`](InterviewWorkflowService.ts) | Luồng phỏng vấn hiện hành (ADR 003): trong transaction tạo `OperationRecord` (idempotency theo `Idempotency-Key`, hash request), đặt quota, ghi `OutboxEvent`, CAS theo `expectedVersion`. Export helper `enqueueEvaluation`, `transaction`, `sha256`… dùng chung với ConversationService. |
| [`topic-progress.ts`](topic-progress.ts) | So điểm chủ đề giữa các lần luyện (4.4): với phiên "Luyện chủ đề này" đã chấm xong, điểm TB từng kỹ năng trọng tâm ở phiên này và các phiên đã chấm trước đó (tối đa 5 lần gần nhất). |
