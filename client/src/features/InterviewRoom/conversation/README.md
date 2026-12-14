# `client/src/features/InterviewRoom/conversation/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các phần giao diện của phòng phỏng vấn hội thoại (`../ConversationRoom.tsx`), tách ra ở SPLIT-1 (14/12/2026) để file phòng chỉ còn trạng thái và việc gửi lượt.

## Các file

| File | Tác dụng |
|---|---|
| [`AnswerComposer.tsx`](AnswerComposer.tsx) | Ô trả lời cho MỘT lượt: nháp lưu sessionStorage, hết giờ tự gửi, nút mic (P4-21), mic tự động + đếm ngược tự gửi trong phòng gọi (CALL-1 C5), nút "Hỏi lại người phỏng vấn" (CLARIFY-1), Bỏ qua / Gửi. |
| [`ChatBubbles.tsx`](ChatBubbles.tsx) | Bong bóng trong khung chat: câu hỏi của người phỏng vấn (hiệu ứng gõ chữ), câu trả lời của ứng viên, cặp hỏi lại / lời làm rõ (CLARIFY-1, REDIRECT-1), lời chào kết (CLOSE-1). |
| [`ConversationHeader.tsx`](ConversationHeader.tsx) | Phần đầu phòng: tiến độ (chủ đề x/5, số câu nối tiếp), đồng hồ lượt, nút vi/en; các nút điều khiển khác truyền vào qua `children`. |
| [`conversation-utils.ts`](conversation-utils.ts) | Hàm và hằng số nhỏ dùng chung: id câu hỏi, khoá nháp, mã lỗi cần tải lại phiên, định dạng đồng hồ, thời gian đọc lời chào kết. |
| [`useFarewellTimer.ts`](useFarewellTimer.ts) | CLOSE-1: hẹn giờ kết thúc nhịp chào kết (đọc xong → 1,5 s; không có giọng đọc → thời gian đọc ước tính). |
| [`useTurnClock.ts`](useTurnClock.ts) | Đồng hồ từng lượt (tính từ lúc hỏi hoặc lần làm rõ cuối) và còn được hỏi lại câu này không. |
