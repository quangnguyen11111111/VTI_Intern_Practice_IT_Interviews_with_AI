# `tests/helpers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Code hỗ trợ viết test: dữ liệu mẫu, hàm tạo dữ liệu nhanh, AI giả.

## Các file

| File | Tác dụng |
|---|---|
| [`ai-fixtures.ts`](ai-fixtures.ts) | Dữ liệu mẫu dùng chung cho test: câu hỏi, câu trả lời, kết quả chấm, file PDF/DOCX/ZIP giả. |
| [`factories.ts`](factories.ts) | Hàm tạo nhanh dữ liệu test (người dùng, danh mục, phiên phỏng vấn) trong DB test. |
| [`ScriptedAiProvider.ts`](ScriptedAiProvider.ts) | AI giả trả lời theo kịch bản định sẵn, dùng thay Gemini trong test. |
