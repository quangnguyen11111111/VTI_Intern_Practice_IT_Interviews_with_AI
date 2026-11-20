# `src/infrastructure/jobs/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Hàng đợi job Agenda và OutboxDispatcher (lấy sự kiện từ bảng Outbox để xử lý).

## Các file

| File | Tác dụng |
|---|---|
| [`AgendaJobScheduler.ts`](AgendaJobScheduler.ts) | Cài đặt `IJobScheduler` bằng Agenda (Mongo): define handler, chạy job, đăng ký job lặp. |
| [`OutboxDispatcher.ts`](OutboxDispatcher.ts) | Poll collection `OutboxEvent` (lease 30s, batch 20, poll 1s, tối đa 10 lần), lease nguyên tử bằng `findOneAndUpdate`, đẩy job sang Agenda, khôi phục event bị treo. |
