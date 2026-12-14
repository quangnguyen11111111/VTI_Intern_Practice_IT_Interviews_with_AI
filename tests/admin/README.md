# `tests/admin/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test chức năng quản trị.

## Các file

| File | Tác dụng |
|---|---|
| [`admin-avatar-server.integration.test.ts`](admin-avatar-server.integration.test.ts) | Kiểm thử API admin bật/tắt máy GPU L4 người phỏng vấn ảo `/admin/avatar-server` (AVATAR-1) với Compute Engine giả (MockAvatarVmGateway): chỉ admin gọi được, Bật/Tắt trả 202 rồi chạy nền, máy chỉ dừng (không xoá), có audit. |
| [`admin-metrics.integration.test.ts`](admin-metrics.integration.test.ts) | Kiểm thử API admin xem số liệu thống kê. |
| [`admin-project-map.integration.test.ts`](admin-project-map.integration.test.ts) | Kiểm thử API admin sơ đồ luồng chức năng: chỉ ADMIN xem được, dữ liệu trả về đúng cấu trúc. |
