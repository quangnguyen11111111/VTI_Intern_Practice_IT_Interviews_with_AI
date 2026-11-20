# `src/config/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Cấu hình: đọc biến môi trường (env.ts), đăng ký dependency injection (di.ts), kết nối MongoDB (database.ts).

## Các file

| File | Tác dụng |
|---|---|
| [`database.ts`](database.ts) | `connectDatabase(env)`: `mongoose.connect` với autoIndex/autoCreate tắt ở production. |
| [`di.ts`](di.ts) | Container tsyringe: đăng ký repository/service theo token chuỗi (`IRoleRepository`, `IAiProvider`…), chọn AI provider (test→Mock, `AI_PROVIDER=ollama`→Ollama, mặc định Gemini) và STT provider (`STT_PROVIDER`: gemini/disabled; whisper ném lỗi khi khởi động), singleton cho scheduler, outbox, processor, event bus. |
| [`env.ts`](env.ts) | Đọc và validate toàn bộ biến môi trường bằng zod (`getEnv()`, kiểu `AppEnv`, `isPlaceholder`). Là nơi duy nhất được đọc `process.env` (có test runtime-env-boundary kiểm tra). |
