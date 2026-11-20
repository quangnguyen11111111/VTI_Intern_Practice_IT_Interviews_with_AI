# `src/services/speech/providers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các nhà cung cấp chuyển giọng nói thành chữ (Gemini / Mock / Disabled) và interface chung. Chọn bằng biến môi trường STT_PROVIDER.

## Các file

| File | Tác dụng |
|---|---|
| [`DisabledSpeechToTextProvider.ts`](DisabledSpeechToTextProvider.ts) | STT bị tắt (báo lỗi khi gọi). |
| [`GeminiSpeechToTextProvider.ts`](GeminiSpeechToTextProvider.ts) | STT bằng Gemini (audio inline). |
| [`ISpeechToTextProvider.ts`](ISpeechToTextProvider.ts) | Hợp đồng STT provider. |
| [`MockSpeechToTextProvider.ts`](MockSpeechToTextProvider.ts) | STT giả cho test. |
