# `tests/question-bank/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test ngân hàng câu hỏi.

## Các file

| File | Tác dụng |
|---|---|
| [`question-bank-admin-api.integration.test.ts`](question-bank-admin-api.integration.test.ts) | Kiểm thử API admin ngân hàng câu hỏi. |
| [`question-bank-curated-seed.integration.test.ts`](question-bank-curated-seed.integration.test.ts) | Kiểm thử seed ngân hàng câu hỏi biên soạn trên DB thật (mongodb-memory-server): câu mới có ngày duyệt của chủ dự án (08/12/2026); câu đã có mà chưa có ngày duyệt chỉ được gắn ngày, không tăng version. |
| [`question-bank-curated.unit.test.ts`](question-bank-curated.unit.test.ts) | Kiểm thử chất lượng ngân hàng câu hỏi biên soạn (C2): đủ 5 câu mỗi vị trí × cấp độ, ý chính hợp lệ, alias không lặp từ của câu hỏi, đáp án mẫu trúng ý chính của chính nó, mã công nghệ/kỹ năng có thật. |
| [`question-bank-seed-wording.unit.test.ts`](question-bank-seed-wording.unit.test.ts) | Kiểm thử câu chữ trong dữ liệu seed ngân hàng câu hỏi. |
