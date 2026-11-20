# `src/services/ai/providers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các "nhà cung cấp" AI cài đặt interface IAiProvider: Gemini (mặc định), Ollama (chạy local, thử nghiệm), Mock (dùng khi test). Chọn bằng biến môi trường AI_PROVIDER.

## Các file

| File | Tác dụng |
|---|---|
| [`GeminiAiProvider.ts`](GeminiAiProvider.ts) | IAiProvider dùng `@google/generative-ai`: sinh câu hỏi, chấm điểm, bóc tách tài liệu; cấu hình model/token theo loại request. |
| [`MockAiProvider.ts`](MockAiProvider.ts) | IAiProvider giả dùng khi NODE_ENV=test. |
| [`OllamaAiProvider.ts`](OllamaAiProvider.ts) | IAiProvider gọi Ollama local (thử nghiệm), timeout dài hơn. |
