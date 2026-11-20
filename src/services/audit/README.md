# `src/services/audit/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Ghi nhật ký kiểm toán (audit log) cho các thao tác quan trọng.

## Các file

| File | Tác dụng |
|---|---|
| [`audited-mutation.ts`](audited-mutation.ts) | Bọc thao tác ghi nghiệp vụ + audit SUCCESS trong một transaction; unique requestId/action chống trùng. |
| [`AuditService.ts`](AuditService.ts) | Ghi nhật ký kiểm toán (ai làm gì, lên tài nguyên nào, kết quả). |
