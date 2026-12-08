# `client/src/features/InterviewRoom/call/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phỏng vấn dạng gọi video kiểu Google Meet với người phỏng vấn ảo (CALL-1 C4). Chỉ là lớp hiển thị
bọc quanh `ConversationRoom`: câu hỏi, lượt trả lời, chấm điểm vẫn đi đúng luồng hội thoại cũ (`POST /turns`).

**Luồng:** `InterviewRoom` bật `callEnabled` khi trình duyệt có WebRTC → `ConversationRoom` hiện `CallPreJoin` (màn hình chờ;
cú bấm "Vào phòng gọi" cũng là thao tác người dùng để trình duyệt cho phát tiếng) → `useAvatarCall.connect()` mở WebRTC chỉ nhận
tới máy GPU qua backend (`/interviews/:id/avatar/*`) → `CallStage` hiện video. Mỗi câu mới: `speak(questionId)`, backend tự lấy
văn bản câu đang hỏi. Lỗi ở bất kỳ bước nào → **dự phòng**: ảnh tĩnh `public/avatars/interviewer-lead.jpg` + giọng của trình
duyệt (`voice/useSpeechSynthesis`), buổi phỏng vấn vẫn chạy bình thường.

**Riêng tư:** camera của ứng viên (`SelfView`) chỉ hiển thị trên máy, không ghi, không gửi đi; WebRTC chỉ nhận (recvonly), trình
duyệt không gửi hình hay tiếng nào tới máy GPU. Lựa chọn "chat" nhớ trong sessionStorage theo phiên.

## Các file

| File | Tác dụng |
|---|---|
| [`useAvatarCall.ts`](useAvatarCall.ts) | Hook kết nối video tới người phỏng vấn ảo: hỏi trạng thái, WebRTC chỉ nhận, chuyển SDP qua backend, đọc câu hiện tại, ngắt lời, gật đầu (`nod`, C5b: chỉ khi live + không nói, cách ≥ 4 s, lỗi bỏ qua), đóng kết nối; lỗi → `fallback`. |
| [`CallPreJoin.tsx`](CallPreJoin.tsx) | Màn hình chờ trước khi vào phòng gọi: xem trước camera, kiểm tra máy dựng hình, chọn "Vào phòng gọi" hoặc "Phỏng vấn dạng chat". |
| [`CallStage.tsx`](CallStage.tsx) | Khung gọi video: ô người phỏng vấn (video hoặc ảnh tĩnh), ô camera, phụ đề, thanh điều khiển (camera, phụ đề, nghe lại, chuyển sang chat). |
| [`SelfView.tsx`](SelfView.tsx) | Ô camera của ứng viên: chỉ hiển thị trên máy, không ghi, không gửi; tắt camera thì dừng hẳn thiết bị. |
| [`useAvatarCall.test.ts`](useAvatarCall.test.ts) | Kiểm thử hook: không có WebRTC / máy tắt → dự phòng, kết nối với peer giả, đọc câu lỗi → dự phòng, unmount → đóng phiên (keepalive), gật đầu (điều kiện + giãn cách). |

Test tích hợp với phòng hội thoại (màn hình chờ, chọn chat, vào phòng gọi ở chế độ dự phòng) nằm trong `../ConversationRoom.test.tsx`.
