# `tests/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test vòng đời phiên phỏng vấn và hội thoại theo lượt.

## Các file

| File | Tác dụng |
|---|---|
| [`conversation-turn-logic.unit.test.ts`](conversation-turn-logic.unit.test.ts) | Kiểm thử logic chấm từng lượt và quyết định câu tiếp theo. |
| [`conversation-turns.integration.test.ts`](conversation-turns.integration.test.ts) | Kiểm thử API phỏng vấn hội thoại theo lượt. |
| [`demonstrated-skill-detector.unit.test.ts`](demonstrated-skill-detector.unit.test.ts) | Kiểm thử phát hiện kỹ năng thể hiện qua câu trả lời. |
| [`interview-analytics.integration.test.ts`](interview-analytics.integration.test.ts) | Kiểm thử API thống kê phỏng vấn. |
| [`interview-concurrency.integration.test.ts`](interview-concurrency.integration.test.ts) | Kiểm thử chống ghi đè khi nhiều request đồng thời (optimistic locking, idempotency). |
| [`interview-generation-blockers.unit.test.ts`](interview-generation-blockers.unit.test.ts) | Kiểm thử các trường hợp chặn sinh câu hỏi. |
| [`interview-scoring.unit.test.ts`](interview-scoring.unit.test.ts) | Kiểm thử công thức điểm tổng theo giai đoạn, câu bỏ trống = 0, 4 chiều mâu thuẫn bị từ chối và được thử lại. |
| [`interview-history.integration.test.ts`](interview-history.integration.test.ts) | Kiểm thử API lịch sử phỏng vấn. |
| [`interview-state-machine.integration.test.ts`](interview-state-machine.integration.test.ts) | Kiểm thử chuyển trạng thái phiên phỏng vấn (State pattern). |
