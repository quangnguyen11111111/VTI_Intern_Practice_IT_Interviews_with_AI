# `client/src/features/InterviewRoom/components/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Component của phòng phỏng vấn.

## Các file

| File | Tác dụng |
|---|---|
| [`AbandonSessionControl.tsx`](AbandonSessionControl.tsx) | Nút "Kết thúc buổi" trong phòng phỏng vấn (M2) + hộp xác nhận: bỏ phiên (không chấm) hoặc, với phiên hội thoại đã trả lời ≥ 2 câu chính, kết thúc sớm và chấm phần đã trả lời. |
| [`AbandonSessionControl.test.tsx`](AbandonSessionControl.test.tsx) | Kiểm thử nút "Kết thúc buổi" (M2): phiên bài thi chỉ có "Bỏ phiên"; < 2 câu chính không được chấm sớm; ≥ 2 câu chính thì gọi API với evaluateAnswered = true. |
| [`InterviewLoadingScreen.tsx`](InterviewLoadingScreen.tsx) | Màn hình chờ trong lúc hệ thống chuẩn bị câu hỏi. |
| [`ProgressBar.tsx`](ProgressBar.tsx) | Thanh tiến độ số câu đã trả lời. |
| [`QuestionCard.tsx`](QuestionCard.tsx) | Thẻ hiển thị một câu hỏi (giai đoạn, ngữ cảnh từ CV/JD). |
| [`QuestionNavigator.tsx`](QuestionNavigator.tsx) | Danh sách số câu để chuyển nhanh giữa các câu (phòng phỏng vấn kiểu cũ). |
| [`QuestionCard.test.tsx`](QuestionCard.test.tsx) | Kiểm thử thẻ câu hỏi hiển thị đúng giai đoạn và ngữ cảnh. |
