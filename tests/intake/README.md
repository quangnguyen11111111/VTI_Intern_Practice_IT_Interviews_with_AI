# `tests/intake/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test tiếp nhận và bóc tách JD/CV.

## Các file

| File | Tác dụng |
|---|---|
| [`cv-sanitizer.unit.test.ts`](cv-sanitizer.unit.test.ts) | Kiểm thử làm sạch / che thông tin cá nhân trong CV. |
| [`file-parsers.unit.test.ts`](file-parsers.unit.test.ts) | Kiểm thử đọc file PDF / DOCX. |
| [`intake-canary-logging.integration.test.ts`](intake-canary-logging.integration.test.ts) | Kiểm thử log không bị rò nội dung CV/JD thô. |
| [`intake-cascade-delete.integration.test.ts`](intake-cascade-delete.integration.test.ts) | Kiểm thử xoá JD/CV thì xoá luôn đánh giá Fit liên quan. |
| [`intake-cv-cache.integration.test.ts`](intake-cv-cache.integration.test.ts) | Kiểm thử cache kết quả bóc tách CV theo hash. |
| [`interview-insights-extraction.unit.test.ts`](interview-insights-extraction.unit.test.ts) | Kiểm thử trích gợi ý phỏng vấn từ JD/CV. |
| [`parse-quality-guard.unit.test.ts`](parse-quality-guard.unit.test.ts) | Kiểm thử chặn file JD/CV xấu trước khi gọi AI. |
| [`parser-timeout.unit.test.ts`](parser-timeout.unit.test.ts) | Kiểm thử giới hạn thời gian khi đọc file. |
