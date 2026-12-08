# `client/src/features/Intake/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tải file JD/CV và xem/sửa kết quả bóc tách.

## Các file

| File | Tác dụng |
|---|---|
| [`DocumentDropzone.test.tsx`](DocumentDropzone.test.tsx) | Kiểm thử ô dán văn bản JD/CV (F-11): nút gửi chỉ bật khi đủ ngưỡng của server (CV 200, JD 80 ký tự không tính khoảng trắng). |
| [`DocumentDropzone.tsx`](DocumentDropzone.tsx) | Ô kéo-thả để tải file JD/CV (PDF/DOCX), dán văn bản (chặn sớm nếu quá ngắn theo đúng ngưỡng của server) hoặc chọn file đã lưu. Prop `kind` (CV/JD) chọn ngưỡng. |
| [`ExtractionReview.test.tsx`](ExtractionReview.test.tsx) | Kiểm thử bảng duyệt kỹ năng CV: kỹ năng AI ghi nhưng không thấy trong chữ CV (H3, textVerified false) có nhãn cảnh báo; kỹ năng đã kiểm hoặc hồ sơ cũ (null) thì không. |
| [`ExtractionReview.tsx`](ExtractionReview.tsx) | Màn hình xem và sửa kết quả bóc tách JD/CV trước khi dùng; kỹ năng không thấy trong CV có nhãn "Không thấy trong CV" (H3). |
| [`InterviewInsightsPanel.tsx`](InterviewInsightsPanel.tsx) | Khối gợi ý phỏng vấn rút ra từ JD và CV (điểm cần chú ý). |
| [`pasted-text.ts`](pasted-text.ts) | Ngưỡng tối thiểu cho văn bản JD/CV dán vào (CV 200, JD 80, khớp `MIN_TEXT_CHARS` của backend) và hàm đếm ký tự không tính khoảng trắng. |
| [`ParseQualityBanner.tsx`](ParseQualityBanner.tsx) | Thông báo khi file JD/CV khó đọc (không có lớp chữ, bố cục phức tạp, ...). |
