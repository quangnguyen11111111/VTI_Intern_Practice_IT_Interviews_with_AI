# `src/domain/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Lõi nghiệp vụ không phụ thuộc framework: trạng thái phiên phỏng vấn, hằng số, interface job/sự kiện.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`events/`](events/README.md) | Interface phát/nhận sự kiện (cài đặt ở infrastructure/events). |
| [`interview/`](interview/README.md) | Mô hình phiên phỏng vấn: kiểu `InterviewStatus` + bảng chuyển trạng thái (thực thi bằng CAS ở luồng Outbox), công thức điểm, hằng số (QUESTION_COUNT), kiểu hội thoại, interface IAiProvider. |
| [`jobs/`](jobs/README.md) | Interface hàng đợi job chạy nền. |
