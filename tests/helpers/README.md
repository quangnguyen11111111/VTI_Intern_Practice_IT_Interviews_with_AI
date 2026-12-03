# `tests/helpers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Code hỗ trợ viết test: dữ liệu mẫu, hàm tạo dữ liệu nhanh, AI giả.

## Các file

| File | Tác dụng |
|---|---|
| [`answer-assessor-cases.ts`](answer-assessor-cases.ts) | Bộ câu thử F-01 cho 45 câu C2: một câu đúng diễn đạt khác đáp án mẫu và một phát biểu sai cho mỗi câu (do Claude soạn, cần thêm câu thật của sinh viên). |
| [`ai-fixtures.ts`](ai-fixtures.ts) | Dữ liệu mẫu dùng chung cho test: câu hỏi, câu trả lời, kết quả chấm, file PDF/DOCX/ZIP giả. |
| [`factories.ts`](factories.ts) | Hàm tạo nhanh dữ liệu test (người dùng, danh mục, phiên phỏng vấn) trong DB test. |
| [`intake-documents.ts`](intake-documents.ts) | Văn bản mẫu (CV, JD tiếng Việt/Anh và tài liệu không liên quan) để kiểm thử bộ chặn tải nhầm / tải bừa file ở bước JD và CV. Dữ liệu bịa, không chứa thông tin cá nhân thật. |
| [`ScriptedAiProvider.ts`](ScriptedAiProvider.ts) | AI giả trả lời theo kịch bản định sẵn, dùng thay Gemini trong test. |
