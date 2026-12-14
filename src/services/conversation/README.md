# `src/services/conversation/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phỏng vấn HỘI THOẠI theo lượt: chấm từng câu trả lời (0 token), quyết định hỏi nối tiếp / sang câu mới / kết thúc, lời dẫn của người phỏng vấn.

## Các file

| File | Tác dụng |
|---|---|
| [`AnswerAssessor.ts`](AnswerAssessor.ts) | Đánh giá cục bộ độ phủ ý chính của câu trả lời (0 token, không phải điểm chính thức). |
| [`conversation-builder.ts`](conversation-builder.ts) | Chuyển SelectedQuestion thành document InterviewQuestion/bản nháp (toQuestionDoc, draftOf, questionFromDraft) và dựng ConversationState ban đầu (buildInitialConversation). |
| [`conversation-summary.ts`](conversation-summary.ts) | summarizeConversation: bản rút gọn an toàn của ConversationState trả cho client (không lộ plan/draft/expectedKeyPoints). |
| [`ConversationService.ts`](ConversationService.ts) | `answerTurn`: nhận một câu trả lời, AnswerAssessor (0 token) → TurnDecider → câu tiếp theo (AI probe ≤ 2 ưu tiên ở câu kỹ thuật / câu kho nhắm ý còn thiếu / câu kho đào sâu khi trả lời tốt / chủ đề kế tiếp / câu kết); lượt cuối gọi `enqueueEvaluation` để chấm qua outbox. |
| [`interviewer-lines.ts`](interviewer-lines.ts) | Lời dẫn mẫu en/vi của người phỏng vấn (chào, xác nhận, chuyển chủ đề), xoay vòng. |
| [`clarification-detector.ts`](clarification-detector.ts) | CLARIFY-1: đoán tin nhắn là câu trả lời / câu hỏi lại / xin đáp án bằng mẫu chữ (0 token). |
| [`clarification-responder.ts`](clarification-responder.ts) | CLARIFY-1: trả lời khi ứng viên hỏi lại: giới hạn lượt, từ chối xin đáp án bằng câu mẫu, gọi AI làm rõ, hậu kiểm chống lộ ý chính. |
| [`closing-responder.ts`](closing-responder.ts) | CLOSE-1: lượt câu kết: ứng viên có hỏi thì người phỏng vấn trả lời dựa trên JD (AI + hậu kiểm chặn số liệu bịa / nhận xét kết quả, lỗi → câu mẫu) rồi chào kết; không hỏi gì → chỉ chào kết (0 token). |
| [`off-topic-redirect.ts`](off-topic-redirect.ts) | REDIRECT-1: kéo ứng viên về câu hỏi khi trả lời lạc đề: lọc 0 token (dài, không trúng ý chính nào), AI xác nhận lạc đề, rồi người phỏng vấn nhắc lại câu hỏi bằng câu mẫu; mỗi câu 1 lần, mỗi phiên 3 lần, không tính lượt hỏi lại. |
| [`TurnDecider.ts`](TurnDecider.ts) | Quyết định FOLLOW_UP \\| NEXT \\| CLOSING \\| FINISH; chọn câu nối tiếp theo ý chính còn thiếu (F-06). |
