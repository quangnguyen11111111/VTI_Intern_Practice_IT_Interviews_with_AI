# `src/services/retention/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Dọn dữ liệu cũ theo chính sách lưu trữ (mặc định tắt, bật bằng RETENTION_MUTATION_ENABLED).

## Các file

| File | Tác dụng |
|---|---|
| [`DataRetentionService.ts`](DataRetentionService.ts) | Dọn dữ liệu theo chính sách retention. Không file nào trong `src/` import; chỉ test `ai-ownership-retention` dùng (mặc định `RETENTION_MUTATION_ENABLED=false`). |
| [`retention-policy.ts`](retention-policy.ts) | Hằng số chính sách retention. |
