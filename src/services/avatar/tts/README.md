# `src/services/avatar/tts/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Đọc văn bản thành giọng nói (Google Cloud TTS / Mock), ra WAV 16 kHz cho LiveTalking.

## Các file

| File | Tác dụng |
|---|---|
| [`ITextToSpeechProvider.ts`](ITextToSpeechProvider.ts) | Hợp đồng chung cho đọc văn bản thành giọng nói (Google Cloud TTS / Mock) dùng cho người phỏng vấn ảo. Kết quả luôn là WAV PCM 16 kHz mono: đúng định dạng LiveTalking nhận ở /humanaudio. |
| [`GoogleCloudTextToSpeechProvider.ts`](GoogleCloudTextToSpeechProvider.ts) | Đọc câu hỏi thành giọng nói bằng Google Cloud Text-to-Speech (REST `text:synthesize`, LINEAR16 16 kHz). Xác thực bằng service account (AVATAR_TTS_KEY_FILE, không có thì VERTEX_KEY_FILE, không có nữa thì ADC của gcloud); tính tiền vào project GCP (credit), giọng theo AVATAR_TTS_VOICE_VI/EN. |
| [`MockTextToSpeechProvider.ts`](MockTextToSpeechProvider.ts) | TTS giả cho test: trả WAV im lặng dài 60 ms mỗi ký tự, không gọi mạng. Văn bản chứa `MOCK_TTS_FAIL_MARKER` thì ném lỗi (giả lập Cloud TTS hỏng). |
