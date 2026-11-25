# `client/src/features/Intake/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tải file JD/CV và xem/sửa kết quả bóc tách.

## Các file

| File | Tác dụng |
|---|---|
| [`DocumentDropzone.tsx`](DocumentDropzone.tsx) | Ô kéo-thả để tải file JD/CV (PDF/DOCX) hoặc chọn file đã lưu. |
| [`ExtractionReview.test.tsx`](ExtractionReview.test.tsx) | Kiểm thử bảng duyệt kỹ năng CV: kỹ năng AI ghi nhưng không thấy trong chữ CV (H3, textVerified false) có nhãn cảnh báo; kỹ năng đã kiểm hoặc hồ sơ cũ (null) thì không. |
| [`ExtractionReview.tsx`](ExtractionReview.tsx) | Màn hình xem và sửa kết quả bóc tách JD/CV trước khi dùng; kỹ năng không thấy trong CV có nhãn "Không thấy trong CV" (H3). |
| [`InterviewInsightsPanel.tsx`](InterviewInsightsPanel.tsx) | Khối gợi ý phỏng vấn rút ra từ JD và CV (điểm cần chú ý). |
| [`ParseQualityBanner.tsx`](ParseQualityBanner.tsx) | Thông báo khi file JD/CV khó đọc (không có lớp chữ, bố cục phức tạp, ...). |
