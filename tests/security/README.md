# `tests/security/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test bảo mật: header, rate limit, hạn mức, log, biến môi trường, CI.

## Các file

| File | Tác dụng |
|---|---|
| [`http-env.unit.test.ts`](http-env.unit.test.ts) | Kiểm thử cấu hình HTTP đọc từ biến môi trường. |
| [`http-security.integration.test.ts`](http-security.integration.test.ts) | Kiểm thử header bảo mật, CORS, giới hạn kích thước body. |
| [`intake-quota-rate-limit.integration.test.ts`](intake-quota-rate-limit.integration.test.ts) | Kiểm thử hạn mức và giới hạn tần suất tải JD/CV. |
| [`logging-redaction.unit.test.ts`](logging-redaction.unit.test.ts) | Kiểm thử che dữ liệu nhạy cảm trong log. |
| [`quota-rate-limit.integration.test.ts`](quota-rate-limit.integration.test.ts) | Kiểm thử hạn mức phỏng vấn và giới hạn tần suất gọi API. |
| [`request-validation.unit.test.ts`](request-validation.unit.test.ts) | Kiểm thử các schema kiểm tra dữ liệu request. |
| [`retention-dry-run-job.unit.test.ts`](retention-dry-run-job.unit.test.ts) | Kiểm thử job retention hằng ngày (M3): luôn gọi runRetentionBatch ở chế độ dry-run (không xoá), ghi log số đếm; lỗi chỉ ghi mã lỗi, không ném ra ngoài làm hỏng hàng đợi job. |
| [`runtime-env-boundary.unit.test.ts`](runtime-env-boundary.unit.test.ts) | Kiểm thử chỉ config/env.ts được đọc process.env. |
| [`security-audit.integration.test.ts`](security-audit.integration.test.ts) | Kiểm thử ghi nhật ký kiểm toán cho thao tác quan trọng. |
| [`security-tooling.unit.test.ts`](security-tooling.unit.test.ts) | Kiểm thử công cụ quét bí mật và kiểm tra artifact trong CI. |
