# `src/domain/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mô hình phiên phỏng vấn: kiểu `InterviewStatus` + bảng chuyển trạng thái (thực thi bằng CAS ở luồng Outbox, M1 25/11/2026 đã gỡ State pattern), công thức điểm, hằng số (QUESTION_COUNT), kiểu hội thoại, interface IAiProvider.

## Các file

| File | Tác dụng |
|---|---|
| [`constants.ts`](constants.ts) | Hằng số `QUESTION_COUNT` (= 5) – nguồn duy nhất cho số câu hỏi của phiên. |
| [`conversation.ts`](conversation.ts) | Kiểu `ConversationState` lưu trên `InterviewSession.conversation` cho phiên hội thoại ADAPTIVE (phiên cũ = null), kèm bản nháp câu hỏi chuẩn bị sẵn cho từng ô. |
| [`scoring.ts`](scoring.ts) | Công thức điểm tổng (nguồn duy nhất): trung bình điểm từng câu có trọng số theo giai đoạn; kiểm tra 4 chiều kỹ năng khớp điểm tổng. |
| [`types.ts`](types.ts) | Kiểu `InterviewStatus` (kèm bảng bước chuyển → hàm thực hiện), kiểu domain dùng chung: interface `IAiProvider` (generateQuestions, evaluateAnswers, extractDocument tuỳ chọn), DTO câu hỏi/đánh giá. |
