# `client/src/features/InterviewSetup/steps/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file là một bước của stepper chuẩn bị phỏng vấn. Bước 1–2 được trang /fit "Đối chiếu CV & JD" dùng lại.

## Các file

| File | Tác dụng |
|---|---|
| [`Step1UploadJd.tsx`](Step1UploadJd.tsx) | Bước 1: tải JD. |
| [`Step2UploadCv.tsx`](Step2UploadCv.tsx) | Bước 2: tải CV, xác nhận kỹ năng rồi tính độ phù hợp (dùng chung cho /setup và /fit). |
| [`Step2UploadCv.test.tsx`](Step2UploadCv.test.tsx) | Kiểm thử ô đồng ý xử lý CV (PRIVACY-1): lời đồng ý nêu Google Gemini, link chính sách mở tab mới, bấm link không tự tick, tick thì gọi API đồng ý. |
| [`Step3ModeAndStart.tsx`](Step3ModeAndStart.tsx) | Bước 3 của "Trải nghiệm phỏng vấn": chọn chế độ luyện tập, xác nhận công nghệ và bắt đầu phỏng vấn (không hiện báo cáo độ phù hợp, báo cáo nằm ở trang "Đối chiếu CV & JD"). |
| [`Step3ModeAndStart.test.tsx`](Step3ModeAndStart.test.tsx) | Kiểm thử bước 3: công nghệ CV đã có xếp trước, công nghệ JD cần mà CV chưa có ghi nhãn "CV chưa có" (TECH-2). |
