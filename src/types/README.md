# `src/types/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Kiểu TypeScript dùng chung (mở rộng Request của Express, kiểu phản hồi API).

## Các file

| File | Tác dụng |
|---|---|
| [`auth.type.ts`](auth.type.ts) | Kiểu JWT payload, AuthTokens. |
| [`express.d.ts`](express.d.ts) | Mở rộng kiểu `Request` (user, tokenPayload…). File khai báo kiểu, không import trực tiếp. |
| [`response.type.ts`](response.type.ts) | Chuẩn JSON trả về `{success, message, data}`. |
