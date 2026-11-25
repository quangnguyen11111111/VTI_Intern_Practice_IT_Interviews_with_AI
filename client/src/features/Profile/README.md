# `client/src/features/Profile/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các khối giao diện của trang hồ sơ cá nhân (`pages/ProfilePage.tsx`).

## Các file

| File | Tác dụng |
|---|---|
| [`DeleteAccountSection.test.tsx`](DeleteAccountSection.test.tsx) | Kiểm thử khối xoá tài khoản (M3): nút xoá chỉ bật khi đã nhập mật khẩu hoặc gõ đúng cụm xác nhận; thành công gọi onDeleted; lỗi từ server hiện ra và không gọi onDeleted. |
| [`DeleteAccountSection.tsx`](DeleteAccountSection.tsx) | Khối "Xoá tài khoản" trên trang hồ sơ (M3): giải thích dữ liệu nào bị xoá, bắt xác nhận lại bằng mật khẩu (tài khoản email) hoặc gõ cụm "XOA TAI KHOAN" (tài khoản Google), gọi DELETE /profile rồi đăng xuất. |
