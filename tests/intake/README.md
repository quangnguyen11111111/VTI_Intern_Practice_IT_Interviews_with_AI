# `tests/intake/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test tiếp nhận và bóc tách JD/CV.

## Các file

| File | Tác dụng |
|---|---|
| [`skill-text-verification.unit.test.ts`](skill-text-verification.unit.test.ts) | Kiểm thử H3: kỹ năng AI trích từ CV mà tên/alias (hoặc kỹ năng con) không có trong chữ CV bị đánh dấu textVerified false, hạ về INFERRED, bỏ số năm, giảm độ mạnh; kỹ năng có thật giữ nguyên; nhánh LEXICAL luôn true. |
| [`document-kind-guard.unit.test.ts`](document-kind-guard.unit.test.ts) | Kiểm thử bộ chấm "giống CV / giống JD" (DocumentKindClassifier) và ParseQualityGuard theo loại tài liệu: chặn file không phải CV/JD và tải nhầm ô (JD vào ô CV, CV vào ô JD). |
| [`cv-sanitizer.unit.test.ts`](cv-sanitizer.unit.test.ts) | Kiểm thử làm sạch / che thông tin cá nhân trong CV. |
| [`file-parsers.unit.test.ts`](file-parsers.unit.test.ts) | Kiểm thử đọc file PDF / DOCX. |
| [`intake-canary-logging.integration.test.ts`](intake-canary-logging.integration.test.ts) | Kiểm thử log không bị rò nội dung CV/JD thô. |
| [`intake-cascade-delete.integration.test.ts`](intake-cascade-delete.integration.test.ts) | Kiểm thử xoá JD/CV thì xoá luôn đánh giá Fit liên quan. |
| [`intake-cv-cache.integration.test.ts`](intake-cv-cache.integration.test.ts) | Kiểm thử cache kết quả bóc tách CV theo hash. |
| [`intake-document-validation.integration.test.ts`](intake-document-validation.integration.test.ts) | Kiểm thử qua HTTP thật việc chặn tải bừa file ở /intake/cv, /intake/jd và /interviews/generate-from-jd: đổi đuôi file (magic bytes), tải nhầm ô CV↔JD, file không phải CV/JD, AI khai sai loại tài liệu, và trích xuất ra rỗng. |
| [`interview-insights-extraction.unit.test.ts`](interview-insights-extraction.unit.test.ts) | Kiểm thử trích gợi ý phỏng vấn từ JD/CV. |
| [`parse-quality-guard.unit.test.ts`](parse-quality-guard.unit.test.ts) | Kiểm thử chặn file JD/CV xấu trước khi gọi AI. |
| [`parser-timeout.unit.test.ts`](parser-timeout.unit.test.ts) | Kiểm thử giới hạn thời gian khi đọc file. |
