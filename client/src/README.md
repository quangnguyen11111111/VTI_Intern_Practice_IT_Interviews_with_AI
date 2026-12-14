# `client/src/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mã nguồn FRONTEND (React + Vite + TailwindCSS). Trang trong `pages/` ghép các khối giao diện từ `features/`, gọi backend qua `services/api/`.

**Quy ước đặt tên:** main.tsx khởi động app; App.tsx khai báo toàn bộ route; index.css chứa bảng màu (@theme).

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`assets/`](assets/README.md) | Ảnh, icon tĩnh. |
| [`auth/`](auth/README.md) | Phiên đăng nhập phía trình duyệt: gọi API có tự refresh token (apiClient), lưu token, store người dùng, chặn trang theo vai trò, Google Sign-In. |
| [`components/`](components/README.md) | Component dùng chung cho nhiều trang. |
| [`features/`](features/README.md) | Các khối giao diện + hook theo TÍNH NĂNG. Tên thư mục trùng với tên trang trong pages/ (ví dụ `features/InterviewHistory` ↔ `pages/InterviewHistoryPage.tsx`). |
| [`i18n/`](i18n/README.md) | Song ngữ giao diện VI/EN (F-13): store ngôn ngữ chung, từ điển `vi.ts`/`en.ts`, hàm `t()`, bảng dịch lỗi API theo `code`, nút chuyển ngôn ngữ. |
| [`pages/`](pages/README.md) | Mỗi file là MỘT TRANG ứng với một route trong App.tsx. Trang chỉ ghép các khối từ features/. |
| [`services/`](services/README.md) | Lớp gọi backend. |
| [`test/`](test/README.md) | Cấu hình chạy test client (vitest + Testing Library). |
| [`types/`](types/README.md) | Kiểu TypeScript dùng chung giữa nhiều feature (bản sao kiểu dữ liệu của backend). |

## Các file

| File | Tác dụng |
|---|---|
| [`App.tsx`](App.tsx) | Khai báo toàn bộ route (react-router-dom) trong `MainLayout`: GuestRoute (login/register/forgot/reset), ProtectedRoute mọi role (profile, change-password), chỉ ADMIN (`/admin/*`), CANDIDATE/INTERVIEWER (`/setup`, `/history`, `/analytics`, `/interview/:sessionId`, `/result`, `/fit` (Đối chiếu CV & JD), `/fit/:id`, `/fit/:id/cv`). |
| [`index.css`](index.css) | File CSS. |
| [`main.tsx`](main.tsx) | Điểm vào React: render `<App/>` trong StrictMode, import `index.css`. |
