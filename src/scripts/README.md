# `src/scripts/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Script chạy tay: đo token, hiệu chỉnh điểm Fit, benchmark Ollama, sửa dữ liệu, gỡ lỗi.

## Các file

| File | Tác dụng |
|---|---|
| [`apply-curated-question-bank.ts`](apply-curated-question-bank.ts) | `npm run db:apply-curated-bank`: áp ngân hàng câu hỏi biên soạn (C2) vào DB đang có, không xoá dữ liệu: câu template `Q-...` PUBLISHED → DRAFT, upsert câu `QC-...`. Mặc định chỉ xem trước, thêm `-- --apply` để ghi. |
| [`check-failed-ai-attempts.ts`](check-failed-ai-attempts.ts) | Script gỡ lỗi: in ra lần gọi AI và thao tác nền bị FAILED gần nhất. |
| [`fit-calibration.ts`](fit-calibration.ts) | `npm run metrics:fit-calibration`: so điểm Fit với cặp CV–JD đã gán nhãn. |
| [`fix-question-bank-wording.ts`](fix-question-bank-wording.ts) | `npm run db:fix-question-wording`: sửa câu seed bị lặp tên công nghệ (không xoá dữ liệu). |
| [`generate-project-map.ts`](generate-project-map.ts) | `npm run project-map:generate`: dựng sơ đồ luồng chức năng từ khai báo trong services/project-map/flows/ + dòng "Tác dụng" của từng file, kiểm tra file / hàm còn tồn tại rồi ghi project-map.generated.json. Thêm `--check` để chỉ kiểm tra file JSON có khớp code không (không ghi). |
| [`ollama-benchmark-fixtures.ts`](ollama-benchmark-fixtures.ts) | Script phụ trợ (chạy tay). |
| [`ollama-benchmark.ts`](ollama-benchmark.ts) | Benchmark Ollama cho 4 luồng AI. |
| [`ollama-raw-benchmark.ts`](ollama-raw-benchmark.ts) | Đo thời gian thô của Ollama theo prompt. |
| [`token-baseline-format.ts`](token-baseline-format.ts) | Script phụ trợ (chạy tay). |
| [`token-baseline-report.ts`](token-baseline-report.ts) | `npm run metrics:token-baseline`: đọc ProviderUsageAttempt, ghi báo cáo token. |
