# `tests/speech/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test phỏng vấn bằng giọng nói.

## Các file

| File | Tác dụng |
|---|---|
| [`speech.unit.test.ts`](speech.unit.test.ts) | Kiểm thử xử lý giọng nói (kiểm file âm thanh, hậu xử lý bản chữ). |
| [`transcription.integration.test.ts`](transcription.integration.test.ts) | Kiểm thử API chuyển giọng nói thành chữ. |
| [`gemini-stt-provider.unit.test.ts`](gemini-stt-provider.unit.test.ts) | Kiểm thử GeminiSpeechToTextProvider gửi giới hạn suy nghĩ (STT_THINKING_BUDGET): mặc định 0, maxOutputTokens cộng thêm ngân sách. |
