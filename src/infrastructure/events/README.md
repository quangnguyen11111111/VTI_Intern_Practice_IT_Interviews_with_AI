# `src/infrastructure/events/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Bus sự kiện trong tiến trình (EventEmitter) để đẩy trạng thái phiên tới SSE.

## Các file

| File | Tác dụng |
|---|---|
| [`InterviewEventBus.ts`](InterviewEventBus.ts) | Event bus in-process dựa trên Node `EventEmitter` (singleton, maxListeners 100). Dùng để đẩy `STATE_CHANGED` tới các kết nối SSE. |
