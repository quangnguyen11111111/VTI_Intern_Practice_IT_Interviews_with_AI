# `src/services/speech/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phỏng vấn bằng GIỌNG NÓI: chuyển file ghi âm thành chữ (không lưu audio, không log bản chữ).

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`providers/`](providers/README.md) | Các nhà cung cấp chuyển giọng nói thành chữ (Gemini / Mock / Disabled) và interface chung. Chọn bằng biến môi trường STT_PROVIDER. |

## Các file

| File | Tác dụng |
|---|---|
| [`audio-validation.ts`](audio-validation.ts) | Kiểm magic bytes khớp mimetype audio. |
| [`transcribe-prompt.ts`](transcribe-prompt.ts) | Prompt chép lời (`TRANSCRIBE_PROMPT_VERSION`). |
| [`transcript.ts`](transcript.ts) | Hậu xử lý bản chữ (chuẩn hoá, chặn output bất thường). |
| [`TranscriptionService.ts`](TranscriptionService.ts) | Giọng nói → chữ cho câu hiện tại: kiểm magic bytes, kiểm câu hiện tại, circuit `transcribe`, hạn mức SttQuotaService; không lưu/log audio hay bản chữ. |
