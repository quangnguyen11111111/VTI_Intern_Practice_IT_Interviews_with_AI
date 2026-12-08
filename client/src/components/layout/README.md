# `client/src/components/layout/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Khung trang: Header, Footer, MainLayout.

## Các file

| File | Tác dụng |
|---|---|
| [`Footer.tsx`](Footer.tsx) | Chân trang (footer) hiển thị ở mọi trang. |
| [`Header.tsx`](Header.tsx) | Thanh điều hướng trên cùng: menu theo vai trò, thông tin tài khoản, nút đăng xuất, nút chuyển ngôn ngữ VI/EN (F-13); chữ lấy từ từ điển i18n. |
| [`MainLayout.test.tsx`](MainLayout.test.tsx) | Test MainLayout: trang thường có Header + Footer; phòng phỏng vấn và sơ đồ luồng chức năng hiển thị toàn màn hình (không Header/Footer). |
| [`MainLayout.tsx`](MainLayout.tsx) | Khung trang chung: Header + nội dung trang + Footer. Phòng phỏng vấn và trang sơ đồ luồng chức năng (/admin/project-map) hiển thị toàn màn hình, không có Header/Footer. |
