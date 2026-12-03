# `src/services/discovery/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phát hiện kỹ năng thật sự thể hiện qua câu trả lời (xác nhận / thổi phồng / ẩn) – không gọi AI.

## Các file

| File | Tác dụng |
|---|---|
| [`DemonstratedSkillDetector.ts`](DemonstratedSkillDetector.ts) | Phân loại kỹ năng CONFIRMED/INFLATED/HIDDEN từ câu trả lời (0 token). |
| [`skill-evidence.ts`](skill-evidence.ts) | Quy tắc thuần (0 token) biến kết quả DemonstratedSkillDetector + chất lượng câu trả lời thành tín hiệu kỹ năng CONFIRMED / INFLATED / HIDDEN của một lượt, và gộp vào tín hiệu cả phiên (F-03). |
