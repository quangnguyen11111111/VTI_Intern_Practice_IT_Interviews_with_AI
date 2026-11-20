# `client/src/features/AdminUsers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Màn hình admin quản lý người dùng.

## Các file

| File | Tác dụng |
|---|---|
| [`AdminUserFilters.tsx`](AdminUserFilters.tsx) | Thanh lọc danh sách người dùng (vai trò, trạng thái, từ khoá). |
| [`AdminUserTable.tsx`](AdminUserTable.tsx) | Bảng danh sách người dùng kèm nút khoá / mở khoá. |
| [`ConfirmActionModal.tsx`](ConfirmActionModal.tsx) | Hộp thoại xác nhận trước khi khoá / mở khoá tài khoản. |
| [`index.ts`](index.ts) | Xuất lại (re-export) các thành phần của feature để import gọn. |
| [`types.ts`](types.ts) | Kiểu dữ liệu người dùng cho trang admin. |
| [`useAdminUsers.ts`](useAdminUsers.ts) | Hook tải danh sách người dùng và thực hiện khoá / mở khoá. |
