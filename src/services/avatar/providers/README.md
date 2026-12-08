# `src/services/avatar/providers/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Máy dựng hình người phỏng vấn (LiveTalking / Disabled / Mock) và interface chung. Chọn bằng biến môi trường AVATAR_PROVIDER.

## Các file

| File | Tác dụng |
|---|---|
| [`IAvatarRenderer.ts`](IAvatarRenderer.ts) | Hợp đồng chung cho máy dựng hình người phỏng vấn ảo (LiveTalking / Disabled / Mock) và lỗi `AvatarRendererError`. Đổi máy dựng hình chỉ bằng env AVATAR_PROVIDER (xem config/di.ts). |
| [`LiveTalkingAvatarRenderer.ts`](LiveTalkingAvatarRenderer.ts) | Gọi máy dựng hình trên VM GPU qua API kiểu LiveTalking (Ditto mặc định từ 07/12/2026, hoặc LiveTalking + MuseTalk; cùng API): /offer, /humanaudio, /interrupt_talk, /nod (chỉ Ditto), /is_speaking, /close_session, /api/admin/sessions; header X-Avatar-Token, timeout AVATAR_TIMEOUT_MS. |
| [`DisabledAvatarRenderer.ts`](DisabledAvatarRenderer.ts) | Máy dựng hình bị tắt (AVATAR_PROVIDER=disabled, mặc định): health báo không sẵn sàng, mọi lệnh khác ném AvatarRendererError UNREACHABLE. Client thấy "không sẵn sàng" thì dùng ảnh tĩnh + giọng trình duyệt. |
| [`MockAvatarRenderer.ts`](MockAvatarRenderer.ts) | Máy dựng hình giả cho test (NODE_ENV=test): ghi lại mọi lệnh vào `MockAvatarRenderer.calls`, giả lập lỗi bằng `MockAvatarRenderer.failNext`. |
