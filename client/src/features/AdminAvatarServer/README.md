# `client/src/features/AdminAvatarServer/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** (AVATAR-1) Trang admin `/admin/avatar-server`: bật / tắt máy GPU L4 người phỏng vấn ảo ngay trên web, không cần vào Google Cloud Console. Trang ở `pages/AdminAvatarServerPage.tsx`.

## Các file

| File | Tác dụng |
|---|---|
| [`types.ts`](types.ts) | Kiểu dữ liệu trang admin bật/tắt máy GPU người phỏng vấn ảo (AVATAR-1), khớp JSON của GET /admin/avatar-server. |
| [`useAdminAvatarServer.ts`](useAdminAvatarServer.ts) | Hook: tải trạng thái, tự hỏi lại mỗi 10 giây khi máy đang chuyển trạng thái (30 giây khi đứng yên), gọi Bật / Tắt rồi tải lại ngay. |
| [`useAdminAvatarServer.test.ts`](useAdminAvatarServer.test.ts) | Kiểm thử hook: tải trạng thái, Bật gọi API rồi tải lại, lỗi API hiện thông báo. |
