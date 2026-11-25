# `src/services/project-map/flows/system/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file khai báo luồng của MỘT chức năng nhóm HỆ THỐNG (khởi động, chuỗi bảo vệ request, Outbox + job nền, lớp AI, script bảo trì) trên sơ đồ `/admin/project-map`. Tên file = mã chức năng (`id`). Thứ tự hiển thị do mảng trong `../system-flows.ts` quyết định.

## Các file

| File | Tác dụng |
|---|---|
| [`ai-layer.ts`](ai-layer.ts) | Luồng "Lớp gọi AI" trên sơ đồ: hợp đồng IAiProvider và 3 provider, các lớp bảo vệ (bọc prompt, kiểm tra output, thử lại, phân loại lỗi, cầu dao, ghi token) và danh sách prompt kèm hằng số phiên bản. |
| [`maintenance-scripts.ts`](maintenance-scripts.ts) | Luồng "Script bảo trì & đo lường" trên sơ đồ: các lệnh npm chạy tay (seed, báo cáo token, hiệu chỉnh Fit, sửa câu seed, gỡ lỗi AI) và phần dọn dữ liệu cũ chưa gắn vào runtime. |
| [`outbox-jobs.ts`](outbox-jobs.ts) | Luồng "Outbox & job nền" trên sơ đồ: vì sao và bằng cách nào việc tốn thời gian (sinh câu hỏi, chấm điểm) được ghi thành lệnh trong transaction, chuyển qua Outbox → Agenda → worker có lease / thử lại, rồi báo về client. |
| [`request-guards.ts`](request-guards.ts) | Luồng "Chuỗi bảo vệ request" trên sơ đồ: các middleware dùng chung đặt trước controller (xác thực, phân quyền, chủ sở hữu, validate, giới hạn tần suất, hạn mức ngày), cách xử lý lỗi thống nhất và audit log. |
| [`startup.ts`](startup.ts) | Luồng "Khởi động server & app Express" trên sơ đồ: server.ts (env, MongoDB, DI, job, outbox, tắt êm) và app.ts (chuỗi middleware chung, gắn route /api/v1, xử lý lỗi), cùng logger có cấu trúc. |
