# `src/utils/parsers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Đọc nội dung file PDF/DOCX (chạy trong tiến trình cô lập, có giới hạn thời gian).

## Các file

| File | Tác dụng |
|---|---|
| [`DocxParser.ts`](DocxParser.ts) | Đọc nội dung chữ từ file DOCX (chạy trong tiến trình cô lập). |
| [`FileParserFactory.ts`](FileParserFactory.ts) | Chọn parser theo mimetype. |
| [`IFileParser.ts`](IFileParser.ts) | Interface chung cho các bộ đọc file. |
| [`isolated-parser.ts`](isolated-parser.ts) | Chạy pdf-parse/mammoth (và yauzl cho DOCX) trong worker cô lập (env rỗng, timeout), giữ cấu trúc dòng PDF. |
| [`PdfParser.ts`](PdfParser.ts) | Đọc nội dung chữ từ file PDF (chạy trong tiến trình cô lập). |
