# `src/services/ai/providers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các "nhà cung cấp" AI cài đặt interface IAiProvider: Gemini (mặc định), Ollama (chạy local, thử nghiệm), Mock (dùng khi test). Chọn bằng biến môi trường AI_PROVIDER.

## Các file

| File | Tác dụng |
|---|---|
| [`GeminiAiProvider.ts`](GeminiAiProvider.ts) | IAiProvider gọi Gemini (AI Studio hoặc Vertex AI, chọn bằng `GEMINI_BACKEND` qua `gemini-client.ts`): sinh câu hỏi, chấm điểm, bóc tách tài liệu; cấu hình model/token theo loại request. |
| [`gemini-client.ts`](gemini-client.ts) | Chọn đường gọi Gemini theo env `GEMINI_BACKEND`: AI Studio (API key) hoặc Vertex AI (service account, tính vào Cloud Billing nên dùng được credit GCP). Cả hai dùng một thư viện `@google/genai` (SDK-1); hai provider Gemini (AI + giọng nói) chỉ gọi file này, nhận cùng một kiểu kết quả. |
| [`MockAiProvider.ts`](MockAiProvider.ts) | IAiProvider giả dùng khi NODE_ENV=test. |
| [`OllamaAiProvider.ts`](OllamaAiProvider.ts) | IAiProvider gọi Ollama local (thử nghiệm), timeout dài hơn. |
