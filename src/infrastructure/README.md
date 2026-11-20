# `src/infrastructure/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Cài đặt kỹ thuật cụ thể: hàng đợi Agenda, Outbox, bus sự kiện, logger.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`events/`](events/README.md) | Bus sự kiện trong tiến trình (EventEmitter) để đẩy trạng thái phiên tới SSE. |
| [`jobs/`](jobs/README.md) | Hàng đợi job Agenda và OutboxDispatcher (lấy sự kiện từ bảng Outbox để xử lý). |
| [`logging/`](logging/README.md) | Logger có che dữ liệu nhạy cảm. |
