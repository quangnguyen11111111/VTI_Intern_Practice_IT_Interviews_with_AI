# `src/domain/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Lõi nghiệp vụ không phụ thuộc framework: trạng thái phiên phỏng vấn, hằng số, interface job/sự kiện.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`events/`](events/README.md) | Interface phát/nhận sự kiện (cài đặt ở infrastructure/events). |
| [`interview/`](interview/README.md) | Mô hình phiên phỏng vấn: State pattern (PENDING → GENERATING → IN_PROGRESS → EVALUATING → COMPLETED/FAILED), hằng số (QUESTION_COUNT), kiểu hội thoại, interface IAiProvider. |
| [`jobs/`](jobs/README.md) | Interface hàng đợi job chạy nền. |
