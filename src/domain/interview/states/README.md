# `src/domain/interview/states/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file là một trạng thái của phiên phỏng vấn và quy định trạng thái đó được làm gì.

## Các file

| File | Tác dụng |
|---|---|
| [`CompletedState.ts`](CompletedState.ts) | State COMPLETED (kết thúc). |
| [`EvaluatingState.ts`](EvaluatingState.ts) | State EVALUATING: chờ chấm điểm, chặn thao tác. |
| [`FailedState.ts`](FailedState.ts) | Trạng thái FAILED: phiên bị lỗi, cho phép thử lại. |
| [`GeneratingState.ts`](GeneratingState.ts) | State GENERATING: chặn thao tác không hợp lệ. |
| [`InProgressState.ts`](InProgressState.ts) | State IN_PROGRESS: nộp bài, lưu tiến độ, có đánh giá đồng bộ dự phòng và lưu feedback từng câu. |
| [`PendingState.ts`](PendingState.ts) | State PENDING (luồng cũ Agenda/ADR 003): xử lý generate → GENERATING. |
