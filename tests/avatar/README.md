# `tests/avatar/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test người phỏng vấn ảo (CALL-1 C3).

## Các file

| File | Tác dụng |
|---|---|
| [`avatar.integration.test.ts`](avatar.integration.test.ts) | Kiểm thử API người phỏng vấn ảo `/interviews/:id/avatar/*` (CALL-1 C3) với máy dựng hình giả (MockAvatarRenderer) và TTS giả: mở/đóng kết nối, chỉ đọc câu đang hỏi, lỗi máy dựng hình → 503 để client chuyển chế độ dự phòng, mất phiên → 409, không cho gửi văn bản tuỳ ý. |
| [`avatar-renderer.unit.test.ts`](avatar-renderer.unit.test.ts) | Kiểm thử LiveTalkingAvatarRenderer (gọi HTTP tới LiveTalking, giả lập fetch) và các hàm thuần của module avatar: spokenText (ghép lời dẫn + câu hỏi, cắt độ dài), wavDurationMs, silentWav. |
