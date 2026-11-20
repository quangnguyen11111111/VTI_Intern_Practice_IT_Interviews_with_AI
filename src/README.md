# `src/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mã nguồn BACKEND (Node.js + Express + TypeScript). Luồng một request: routes → middlewares → controllers → services → repositories → models → MongoDB.

**Quy ước đặt tên:** server.ts khởi động server; app.ts dựng ứng dụng Express.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`config/`](config/README.md) | Cấu hình: đọc biến môi trường (env.ts), đăng ký dependency injection (di.ts), kết nối MongoDB (database.ts). |
| [`controllers/`](controllers/README.md) | Nhận request HTTP, gọi service tương ứng, trả JSON. Không chứa nghiệp vụ. |
| [`domain/`](domain/README.md) | Lõi nghiệp vụ không phụ thuộc framework: trạng thái phiên phỏng vấn, hằng số, interface job/sự kiện. |
| [`infrastructure/`](infrastructure/README.md) | Cài đặt kỹ thuật cụ thể: hàng đợi Agenda, Outbox, bus sự kiện, logger. |
| [`middlewares/`](middlewares/README.md) | Các bước kiểm tra chạy TRƯỚC controller: đăng nhập, phân quyền, sở hữu dữ liệu, kiểm tra dữ liệu gửi lên, giới hạn tần suất, hạn mức, upload file, xử lý lỗi. |
| [`models/`](models/README.md) | Định nghĩa cấu trúc các bảng (collection) MongoDB bằng Mongoose: trường, kiểu, index. |
| [`repositories/`](repositories/README.md) | Đọc/ghi MongoDB. Service chỉ làm việc với interface, không gọi model trực tiếp. |
| [`routes/`](routes/README.md) | Khai báo đường dẫn API (URL) và gắn chuỗi middleware + controller cho từng URL. Tất cả nằm dưới tiền tố /api/v1. |
| [`scripts/`](scripts/README.md) | Script chạy tay: đo token, hiệu chỉnh điểm Fit, benchmark Ollama, sửa dữ liệu, gỡ lỗi. |
| [`seeds/`](seeds/README.md) | Dữ liệu khởi tạo DB (`npm run db:seed` – XOÁ SẠCH rồi seed lại, không chạy trên production). |
| [`services/`](services/README.md) | NGHIỆP VỤ chính của hệ thống, chia theo module (mỗi thư mục con là một mảng chức năng). |
| [`types/`](types/README.md) | Kiểu TypeScript dùng chung (mở rộng Request của Express, kiểu phản hồi API). |
| [`utils/`](utils/README.md) | Hàm tiện ích dùng chung: lỗi AppError, JWT, che dữ liệu, bọc controller async. |
| [`validators/`](validators/README.md) | Schema zod kiểm tra dữ liệu gửi lên (body, query, params). Được dùng qua middleware validate. |

## Các file

| File | Tác dụng |
|---|---|
| [`app.ts`](app.ts) | Factory `createApp()` dựng Express app: requestContext → httpLogger → helmet (CSP cho Google GSI) → CORS whitelist → enforceContentType → JSON/urlencoded body limit → `/health` → `/api/v1` → 404 API → phục vụ `client/dist` (SPA fallback) → globalErrorHandler. |
| [`server.ts`](server.ts) | Điểm vào runtime: kết nối MongoDB, resolve AgendaJobScheduler, đăng ký 3 job handler (GENERATE_QUESTIONS, EVALUATE_ANSWERS, TAXONOMY_PROPOSAL_SCAN), lên lịch quét taxonomy 24h, khởi động OutboxDispatcher, listen PORT, graceful shutdown (SIGTERM/SIGINT). |
