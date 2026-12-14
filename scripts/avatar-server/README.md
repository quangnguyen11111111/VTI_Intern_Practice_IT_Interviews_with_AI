# avatar-server: máy GPU chạy người phỏng vấn ảo (CALL-1, bước C2)

Bật/tắt máy GPU trên Google Cloud chạy người phỏng vấn ảo, tạo khuôn mặt nói theo giọng và phát qua WebRTC. Từ 07/12/2026 mặc định là **Ditto** (`vm/ditto_server.py`: một ảnh → môi + biểu cảm + đầu + mắt), người phỏng vấn `interviewer_lead_m`; bản cũ **LiveTalking + MuseTalk 1.5** vẫn chạy được bằng `AVATAR_RENDERER=livetalking AVATAR_ID=interviewer_f`. Cả hai cùng API ở cổng 8010 nên backend không đổi. GPU **chỉ bật khi code hoặc demo**. Khi máy tắt, ứng dụng chuyển sang chế độ dự phòng: ảnh tĩnh + giọng của trình duyệt.

Kế hoạch: `.cvm/plans/2026-12-07-phong-van-truc-tuyen-nguoi-phong-van-ao.md` (mục 8). Nhật ký đo và lỗi: `backend/docs/nhat-ky-cai-tien-sau-danh-gia.md` (các mục CALL-1, C0, C2).

## Các file

| File | Chạy ở đâu | Tác dụng |
|---|---|---|
| `avatar-server.sh` | Máy dev (Git Bash) | Script điều khiển: `start [dev\|demo]`, `stop`, `status`, `allow-ip`, `logs`, `reload`, `ssh`, `keep`, `set-face` (ảnh cho Ditto), `make-avatar` (avatar LiveTalking), `bake-image`, `build-image`. Biến `AVATAR_RENDERER` (ditto/livetalking), `AVATAR_ID` |
| `vm/startup.sh` | VM, bằng root, mỗi lần khởi động | Lấy các file bên dưới từ metadata, cấu hình coturn, chạy server theo metadata `renderer` (Ditto hoặc LiveTalking; unit systemd vẫn tên `livetalking`) bằng systemd, làm nóng, bật bộ tự tắt. Kết quả ghi bằng cờ `/opt/avatar-server/READY` hoặc `FAILED` |
| `vm/run_livetalking.py` | VM | Chạy `app.py` của LiveTalking kèm các bản vá viết bằng monkeypatch (không sửa file thư viện): vai DTLS cho aiortc (server trả `a=setup:passive`); kiểm header `X-Avatar-Token` (trừ request từ chính máy); thêm `POST /close_session` để backend đóng phiên; tự đóng phiên quá `LT_SESSION_MAX_MINUTES` (90) phút |
| `vm/warmup.py` | VM | Mở một phiên WebRTC giả rồi đóng hẳn bằng `/close_session` (nếu không, phiên này thành phiên "ma"). Nếu không làm nóng, phiên đầu tiên sau khi server khởi động sẽ lỗi |
| `vm/bake_silent_frames.py` | VM (do `make-avatar` gửi lên) | Bước 2 của `make-avatar`: MuseTalk vẽ miệng ngậm cho mọi khung (âm thanh câm), tính lại ảnh tham chiếu (latents) từ khung đã ngậm, 2 vòng, rồi chọn **khung neo** có dáng miệng điển hình nhất (~1 phút cho 192 khung) |
| `vm/still_loop.py` | VM (do `make-avatar` gửi lên) | Bước 3 của `make-avatar`: dựng video 6 giây từ **một** khung neo (miệng ngậm, mắt mở) + chuyển động "thở" rất nhẹ của cả khung, rồi tạo avatar lại từ video đó. Lúc im môi đứng yên, không có đường ghép; khi nói MuseTalk vẽ miệng trên khuôn mặt đứng yên. Chọn khung neo bằng `AVATAR_ANCHOR` (khung tự chọn có thể rơi vào lúc chớp mắt) |
| `vm/setup_liveportrait.sh` | VM, chạy 1 lần | Cài LivePortrait (commit cố định) + vá thêm vùng chuyển động `pose_eyes` (đầu + mắt, không đụng môi). Dùng để **dựng trước** clip trạng thái, không chạy lúc phỏng vấn. Model nhận diện mặt InsightFace chỉ dùng phi thương mại |
| `vm/make_state_clips.py` | VM, venv LivePortrait | Từ ảnh neo (miệng ngậm, mắt mở) + template chuyển động trích từ video Veo, dựng clip `listen` (12 giây, đầu giảm còn 40%, chớp mắt không đều 2,5–5,5 giây), `nod` (gật 1 lần), `think` (quay nhẹ sang bên rồi về) |
| `vm/measure_lip_wobble.py` | VM | Đo độ rung của môi lúc im sau khi trừ chuyển động đầu (canh affine vùng mắt-mũi) |
| `vm/install_state_clips.py` | VM | (A2, tạm dừng) Cài clip nghĩ/gật vào avatar LiveTalking (`states/states.json`); `run_livetalking.py` thêm `POST /avatar_state` |
| `vm/ditto_server.py` | VM, venv `~/ditto` | **Thay LiveTalking + MuseTalk (đang thử).** Server Ditto cùng API với LiveTalking (`/offer`, `/humanaudio`, `/interrupt_talk`, `/is_speaking`, `/close_session`, `/api/admin/sessions`, token) + `/nod` (C5b: gật đầu, cộng pitch 0 → `DITTO_NOD_DEG`=6° → 0 trong `DITTO_NOD_FRAMES`=18 khung; đang nói hoặc chưa đủ `DITTO_NOD_GAP_S`=3 s từ lần trước thì bỏ qua): luồng âm thanh liên tục (giọng hoặc im) → Ditto sinh môi + biểu cảm + đầu + mắt từ **một ảnh** → WebRTC 25 khung/giây. 1 phiên/GPU; bỏ ~3–9 % khung khi Ditto tụt để không trễ dồn. Log đo: `speech start latency_ms` (nhận audio → khung có giọng đầu tiên được phát, ~1,3–1,5 s), `nod #n lag_frames`, khi đóng phiên `skipped` / `underruns`; xem bằng `avatar-server.sh ssh` + `sudo journalctl -u livetalking -a`. Cài Ditto: `e2e-insights/gpu-bench/ditto/setup_ditto.sh` + `build_native.py` (engine TensorRT riêng cho L4) |
| `vm/idle_watch.sh` | VM | Tự tắt máy khi avatar không nói câu nào trong `IDLE_MINUTES` phút (mặc định 30), hoặc khi server không trả lời `DOWN_MINUTES` phút liên tục (mặc định 15: crash lặp, không khởi động được). Bật ngay đầu `startup.sh`, trước mọi lối thoát lỗi. `avatar-server.sh keep <phút>` giữ máy có hạn (tối đa 240) khi đang dựng avatar/clip |
| `avatars/` | Máy dev | Video nguồn của avatar (người hư cấu do AI tạo) và ghi chú nguồn gốc. Xem `avatars/README.md` |
| `vm/setup.sh` | VM, chạy 1 lần | Cài từ đầu MuseTalk (để tạo avatar), LiveTalking (để chạy thật) và coturn. `build-image` sẽ gọi file này |

Các file trong `vm/` được gửi lên VM qua **metadata**. Vì vậy khi sửa chúng, chỉ cần chạy `reload`, không phải dựng lại image.

## Dùng nhanh

```bash
bash avatar-server.sh start dev     # spot, rẻ, có thể bị thu hồi; ~7 phút đến khi READY
bash avatar-server.sh allow-ip      # mở firewall cho IP hiện tại (cổng 8010, TURN 3478, UDP)
bash avatar-server.sh status        # trạng thái | IP | số phiên
bash avatar-server.sh stop          # dừng VM (giữ đĩa + IP tĩnh); destroy = xoá hẳn
```

Trước buổi bảo vệ, dùng `start demo` để chạy máy standard (không bị thu hồi giữa chừng).

## Ba lớp chặn tiền

1. `idle_watch.sh` tắt máy khi rảnh, hoặc khi server không trả lời 15 phút liên tục (từ 08/12/2026; trước đó server crash lặp giữ VM chạy ~5 giờ).
2. Cờ `--max-run-duration` (mặc định 6h, đổi bằng `AVATAR_MAX_RUN`) kèm `--instance-termination-action=STOP`: Google tự dừng VM khi hết giờ (VM tạo trước 08/12/2026 dùng DELETE).
3. Thói quen bấm Tắt (trang admin) hoặc chạy `stop` sau mỗi buổi.

Nếu bộ tự tắt đã tắt máy, VM chuyển sang STOPPED và chỉ còn tính tiền đĩa. Lần `start` (hoặc nút Bật) tiếp theo bật lại đúng máy đó.

**Kernel bị ghim (08/12/2026):** module NVIDIA chỉ có cho kernel `6.8.0-1074-gcp`. Ubuntu từng tự nâng kernel lên `1077` và lỗi này lọt vào image, làm driver không nạp và Ditto crash (SEGV). Image từ 08/12 đã được sửa: GRUB khởi động kernel 1074 (`/etc/default/grub.d/99-avatar-pin-kernel.cfg`), `apt-mark hold` các gói kernel + module NVIDIA, tắt `unattended-upgrades` và `apt-daily*.timer`. Muốn nâng kernel thì phải cài `linux-modules-nvidia-580-server-open-<kernel mới>` cùng lúc, rồi kiểm tra bằng `nvidia-smi` trước khi chạy `bake-image`.

## Cấu hình

- Biến môi trường (đều có giá trị mặc định): `AVATAR_GCP_PROJECT`, `AVATAR_GCP_REGION`, `AVATAR_GCP_ZONES` (thử lần lượt từng zone vì L4 hay hết hàng), `AVATAR_VM_NAME`, `AVATAR_MACHINE_TYPE`, `AVATAR_ID`, `AVATAR_IDLE_MINUTES`, `AVATAR_MAX_RUN`, `GCLOUD`.
- Bí mật nằm **ngoài repo**, ở `~/.config/avatar-server/`: khoá SSH `id_ed25519`, mật khẩu TURN `turn-password`, token API `api-token`. Script tự sinh nếu chưa có.

## Nối với backend (C3)

Sau `start`, lệnh `status` in ra các dòng cần đặt trong `backend/.env`:

```
AVATAR_PROVIDER=livetalking
AVATAR_SERVER_URL=http://<IP tĩnh>:8010
AVATAR_SERVER_TOKEN=<nội dung file ~/.config/avatar-server/api-token>
```

- Trình duyệt **không** gọi thẳng cổng 8010: backend chuyển SDP hộ (`POST /api/v1/interviews/:id/avatar/session`) và gửi giọng đọc câu hỏi. Trình duyệt chỉ nhận video/audio qua UDP.
- Máy GPU từ chối mọi request thiếu token (401). Firewall vẫn chỉ mở cổng 8010 cho IP của máy dev (`allow-ip`).
- Giọng đọc câu hỏi dùng Google Cloud TTS (`AVATAR_TTS_*`), cần bật `texttospeech.googleapis.com` trên project.

## Bật / tắt từ trang admin (AVATAR-1, 08/12/2026)

Từ 08/12/2026 máy GPU là **một VM cố định**: `stop` chỉ DỪNG máy (giữ đĩa 150 GB + IP tĩnh, tốn khoảng 15 USD/tháng tiền đĩa), `start` bật lại đúng máy đó (đẩy `vm/*` mới nhất vào metadata trước khi bật). Bộ tự tắt và giới hạn 6h cũng chỉ dừng máy. Muốn xoá hẳn: `destroy`.

Trang `/admin/avatar-server` (chỉ admin) bật / tắt đúng máy này qua Compute Engine API, không cần gcloud hay Google Cloud Console. Chuẩn bị **một lần** trên máy dev:

```bash
bash avatar-server.sh start           # lần đầu: tạo VM cố định từ image (các lần sau: bật lại)
bash avatar-server.sh stop            # dừng máy
bash avatar-server.sh make-admin-sa   # service account avatar-vm-admin + vai trò avatarVmController + khoá ~/.config/avatar-server/avatar-vm-admin.json
```

Rồi đặt trong `backend/.env` (khoá để ngoài repo, KHÔNG commit):

```
AVATAR_VM_CONTROL=enabled
AVATAR_GCP_PROJECT=gen-lang-client-0525065637
AVATAR_GCP_KEY_FILE=<đường dẫn file khoá avatar-vm-admin.json>
# và để có video thật trong phòng gọi:
AVATAR_PROVIDER=livetalking
AVATAR_SERVER_URL=http://35.185.178.255:8010
AVATAR_SERVER_TOKEN=<nội dung file ~/.config/avatar-server/api-token>
```

- Vai trò `avatarVmController` chỉ có 5 quyền: `compute.instances.get/list/start/stop`, `compute.zoneOperations.get`. Không tạo / xoá / sửa được gì.
- VM tạo từ 08/12/2026 không gắn service account (`--no-service-account`; `startup.sh` chỉ đọc metadata).
- Máy gắn cố định một zone: zone đó hết GPU L4 thì nút Bật báo lỗi, thử lại sau vài phút (hoặc `destroy` rồi `start` để tạo ở zone khác).
- Nút Bật trên web dùng đúng chế độ hiện tại của máy (spot hoặc standard). Đổi chế độ cho buổi bảo vệ: `start demo` bằng script (máy phải đang tắt).
- Nút Bật trên web **không** đẩy `vm/*` mới: sửa file trong `vm/` thì dùng `start` (khi máy tắt) hoặc `reload` (khi máy chạy).

## Đã kiểm / chưa kiểm (07/12/2026)

- Đã kiểm:
  - `start dev` từ image: ~7 phút.
  - `reload`: ~1,5 phút.
  - Phiên WebRTC sau warmup: 24,9 FPS, 0 khung hình rớt.
  - Bộ tự tắt: VM tự tắt đúng ngưỡng (thử với 3 phút), xem nhật ký mục "CALL-1 C2".
  - `make-avatar` (3 bước, ~7,5 phút) và `bake-image`: làm avatar `interviewer_f`, xem nhật ký mục "CALL-1 C1" và "CALL-1 đồng bộ môi".
  - Đồng bộ môi đo bằng `e2e-insights/gpu-bench/lipsync-measure.mjs` (Edge nhận WebRTC, đo độ mở miệng theo từng khung so với độ to tiếng, ghi webm có tiếng). Audio thử: `make-count-wav.mjs`.
- Chưa kiểm:
  - TURN khi coturn chạy cùng VM với LiveTalking (hairpin): relay chưa thông. Mạng thường không cần TURN.
  - `start` khi VM cũ đang STOPPED.
  - `build-image` (dựng image từ đầu).
