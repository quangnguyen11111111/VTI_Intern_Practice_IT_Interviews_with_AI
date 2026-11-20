# `src/domain/jobs/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Interface hàng đợi job chạy nền.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`handlers/`](handlers/README.md) | Các job chạy nền: sinh câu hỏi, chấm điểm (luồng cũ), đề xuất kỹ năng mới (chạy mỗi 24h). |

## Các file

| File | Tác dụng |
|---|---|
| [`IJobHandler.ts`](IJobHandler.ts) | Interface cho một job chạy nền (tên job + hàm xử lý). |
| [`IJobScheduler.ts`](IJobScheduler.ts) | Interface scheduler (đăng ký handler, lên lịch job). |
