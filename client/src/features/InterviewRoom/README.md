# `client/src/features/InterviewRoom/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phòng phỏng vấn: ConversationRoom (dạng chat, phiên mới) và InterviewRoom (dạng bài thi, phiên cũ).

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`call/`](call/README.md) | Phỏng vấn dạng gọi video (CALL-1 C4): màn hình chờ, ô người phỏng vấn ảo (WebRTC), ô camera, phụ đề, chế độ dự phòng. |
| [`conversation/`](conversation/README.md) | Giao diện của phòng hội thoại tách khỏi ConversationRoom (SPLIT-1): bong bóng chat, ô trả lời, phần đầu phòng, đồng hồ lượt, nhịp chào kết. |
| [`components/`](components/README.md) | Component của phòng phỏng vấn. |
| [`hooks/`](hooks/README.md) | Hook của phòng phỏng vấn: nhận trạng thái qua SSE, tự lưu nháp, đếm giờ, ... |
| [`voice/`](voice/README.md) | Trả lời bằng giọng nói: đọc câu hỏi, ghi âm, chuyển thành chữ. |

## Các file

| File | Tác dụng |
|---|---|
| [`constants.ts`](constants.ts) | Hằng số mặc định của phòng phỏng vấn (số câu, thời gian mỗi câu), bản sao giá trị mặc định ở backend để đồng hồ có giá trị dự phòng. |
| [`ConversationRoom.tsx`](ConversationRoom.tsx) | Phòng phỏng vấn dạng chat cho phiên ADAPTIVE: ô trả lời theo lượt (lưu nháp sessionStorage, hết giờ tự gửi), tích hợp giọng nói (P4-21), chế độ gọi video với người phỏng vấn ảo khi `callEnabled` (CALL-1 C4), hỏi lại người phỏng vấn về câu hỏi (CLARIFY-1). Giữ trạng thái phòng và gửi lượt; giao diện con ở `conversation/`. |
| [`InterviewRoom.tsx`](InterviewRoom.tsx) | Bộ chọn phòng phỏng vấn: màn hình chờ khi đang sinh câu / chấm điểm, phiên hội thoại → ConversationRoom, phiên bài thi 5 câu (kiểu cũ) → ExamRoom. |
| [`types.ts`](types.ts) | Kiểu dữ liệu phòng phỏng vấn (câu hỏi, giai đoạn, nội dung song ngữ). |
| [`constants.test.ts`](constants.test.ts) | Kiểm thử các hằng số / nhãn của phòng phỏng vấn. |
| [`ConversationRoom.test.tsx`](ConversationRoom.test.tsx) | Kiểm thử phòng phỏng vấn dạng hội thoại. |
