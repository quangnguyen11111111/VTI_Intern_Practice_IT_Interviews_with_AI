# `client/src/features/InterviewResult/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Kết quả một buổi phỏng vấn: điểm, radar, nhận xét, lộ trình học, độ phủ JD.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`components/`](components/README.md) | Component của màn hình kết quả. |

## Các file

| File | Tác dụng |
|---|---|
| [`dimensions.ts`](dimensions.ts) | Danh sách 5 tiêu chí chấm điểm (tên tiếng Anh do server trả) và `dimensionLabel(name, lang)` dịch tên tiêu chí (F-13); dùng chung cho radar trang kết quả và trang thống kê. |
| [`dimensions.test.ts`](dimensions.test.ts) | Kiểm thử `dimensionLabel`: dịch vi/en, tên tiêu chí lạ giữ nguyên. |
