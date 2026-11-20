# `client/src/features/InterviewRoom/hooks/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Hook của phòng phỏng vấn: nhận trạng thái qua SSE, tự lưu nháp, đếm giờ, ...

## Các file

| File | Tác dụng |
|---|---|
| [`useAutosave.ts`](useAutosave.ts) | Hook tự lưu nháp câu trả lời vào sessionStorage. |
| [`useBeforeUnload.ts`](useBeforeUnload.ts) | Hook cảnh báo khi người dùng đóng tab lúc đang phỏng vấn. |
| [`useInterviewSession.ts`](useInterviewSession.ts) | Tải phiên, kết hợp SSE + polling để không kẹt ở màn hình loading. |
| [`useInterviewSSE.ts`](useInterviewSSE.ts) | Đọc SSE `/interviews/:id/stream` bằng fetch stream, bỏ sự kiện version cũ, retry và polling dự phòng. |
| [`useInterviewTimer.ts`](useInterviewTimer.ts) | Hook đếm giờ làm bài. |
| [`useInterviewSSE.test.ts`](useInterviewSSE.test.ts) | Kiểm thử hook nhận trạng thái phiên qua SSE. |
