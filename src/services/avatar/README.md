# `src/services/avatar/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Người phỏng vấn ảo cho phòng gọi video (CALL-1): kết nối WebRTC tới máy dựng hình LiveTalking trên VM GPU, đọc câu đang hỏi bằng Cloud TTS để avatar nhép môi. Máy GPU vận hành bằng `scripts/avatar-server/`.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`providers/`](providers/README.md) | Máy dựng hình người phỏng vấn (LiveTalking / Disabled / Mock) và interface chung. Chọn bằng biến môi trường AVATAR_PROVIDER. |
| [`vm/`](vm/README.md) | (AVATAR-1) Admin bật/tắt máy GPU L4 cố định trên Google Cloud ngay trên giao diện web: AvatarVmService + lớp gọi Compute Engine API (thật / giả cho test). |
| [`tts/`](tts/README.md) | Đọc văn bản thành giọng nói (Google Cloud TTS / Mock), ra WAV 16 kHz cho LiveTalking. |

## Các file

| File | Tác dụng |
|---|---|
| [`AvatarService.ts`](AvatarService.ts) | Người phỏng vấn ảo cho phiên hội thoại: mở/đóng kết nối video (chuyển SDP sang máy dựng hình), đọc CÂU HIỆN TẠI của phiên (lời dẫn + câu hỏi → Cloud TTS → LiveTalking), ngắt lời, báo trạng thái để client chọn video thật hay chế độ dự phòng. Không đổi trạng thái phiên, không chấm điểm. |
