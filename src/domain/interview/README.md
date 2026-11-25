# `src/domain/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mô hình phiên phỏng vấn: State pattern (PENDING → GENERATING → IN_PROGRESS → EVALUATING → COMPLETED/FAILED), hằng số (QUESTION_COUNT), kiểu hội thoại, interface IAiProvider.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`exceptions/`](exceptions/README.md) | Lỗi riêng của phiên phỏng vấn. |
| [`states/`](states/README.md) | Mỗi file là một trạng thái của phiên phỏng vấn và quy định trạng thái đó được làm gì. |

## Các file

| File | Tác dụng |
|---|---|
| [`constants.ts`](constants.ts) | Hằng số `QUESTION_COUNT` (= 5) – nguồn duy nhất cho số câu hỏi của phiên. |
| [`conversation.ts`](conversation.ts) | Kiểu `ConversationState` lưu trên `InterviewSession.conversation` cho phiên hội thoại ADAPTIVE (phiên cũ = null), kèm bản nháp câu hỏi chuẩn bị sẵn cho từng ô. |
| [`IInterviewState.ts`](IInterviewState.ts) | Interface chung cho mọi trạng thái phiên phỏng vấn (State pattern): getName, generate, submit, saveProgress. |
| [`InterviewContext.ts`](InterviewContext.ts) | Context của State pattern: giữ state hiện tại, version, repository; `changeState` cập nhật DB; uỷ quyền `generate`/`submit` cho state. |
| [`scoring.ts`](scoring.ts) | Công thức điểm tổng (nguồn duy nhất): trung bình điểm từng câu có trọng số theo giai đoạn; kiểm tra 4 chiều kỹ năng khớp điểm tổng. |
| [`types.ts`](types.ts) | Kiểu domain dùng chung: interface `IAiProvider` (generateQuestions, evaluateAnswers, extractDocument tuỳ chọn), DTO câu hỏi/đánh giá. |
