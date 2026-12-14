# `src/services/avatar/vm/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** (AVATAR-1, 08/12/2026) Cho admin bật/tắt máy GPU L4 người phỏng vấn ảo trên trang `/admin/avatar-server`, không cần vào Google Cloud Console. Máy là MỘT VM cố định (tạo một lần bằng `scripts/avatar-server/avatar-server.sh start`): Bật = start, Tắt = stop (giữ đĩa + IP tĩnh). Backend gọi Compute Engine API bằng service account riêng (`make-admin-sa`). Bật bằng `AVATAR_VM_CONTROL=enabled`.

## Các file

| File | Tác dụng |
|---|---|
| [`AvatarVmService.ts`](AvatarVmService.ts) | Admin bật/tắt máy GPU L4 người phỏng vấn ảo ngay trên giao diện web (AVATAR-1), không cần vào Google Cloud Console: xem trạng thái VM + Ditto, Bật = start VM cố định, Tắt = stop VM (giữ đĩa + IP tĩnh). Ghi audit. |
| [`IAvatarVmGateway.ts`](IAvatarVmGateway.ts) | Khai báo (interface) lớp mỏng gọi Google Compute Engine: xem trạng thái, bật (start), tắt (stop) ĐÚNG MỘT VM cố định. AvatarVmService chỉ dùng interface này nên test được bằng bản giả. |
| [`GoogleComputeAvatarVmGateway.ts`](GoogleComputeAvatarVmGateway.ts) | Gọi Google Compute Engine API (thư viện @google-cloud/compute) bằng service account riêng (AVATAR_GCP_KEY_FILE) để xem / bật / tắt máy GPU cố định. Không chứa logic nghiệp vụ. |
| [`MockAvatarVmGateway.ts`](MockAvatarVmGateway.ts) | Compute Engine giả cho test (NODE_ENV=test): giữ VM trong bộ nhớ, ghi lại mọi lệnh, giả lập lỗi, giữ start/stop chưa xong bằng `hold()`. |
