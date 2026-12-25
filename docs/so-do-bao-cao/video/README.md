# `so-do-bao-cao/video/` – Video thuyết minh sơ đồ

**Thư mục này để làm gì:** dựng video giải thích từng sơ đồ, để chủ dự án nghe lại và tự kiểm tra sơ đồ có đúng nghiệp vụ không. Mỗi video:

- đi lần lượt từng phần tử trên sơ đồ thật (camera phóng vào chỗ đang nói, chấm cam chạy theo mũi tên);
- đọc lời thuyết minh bằng giọng tiếng Việt;
- hiện đoạn code tương ứng, **trích nguyên văn theo số dòng lúc dựng** (không chép tay);
- gắn kết luận cho từng phần: khớp với code / khớp một phần / sơ đồ chưa đúng / code chưa làm, kèm mã lỗi trong [../review-logic-nghiep-vu-2026-12-23.md](../review-logic-nghiep-vu-2026-12-23.md).

| File / thư mục | Tác dụng |
|---|---|
| [_lam-video.mjs](_lam-video.mjs) | Dựng một video từ kịch bản: đọc lời, sinh trang HTML có `window.seek(t)`, quay bằng seek2mp4, ghép tiếng |
| [_giong-doc.mjs](_giong-doc.mjs) | Đọc lời bằng Google Cloud TTS (giọng `vi-VN-Chirp3-HD-Charon`), dùng khoá dịch vụ sẵn có của người phỏng vấn ảo; cache WAV theo nội dung |
| [kich-ban/](kich-ban/README.md) | Kịch bản từng video: lời đọc, phần tử cần làm nổi bật, đoạn code đối chiếu, kết luận |
| `out/` | Kết quả: `.mp4` (video), `.html` (trang xem thử, mở bằng trình duyệt), `.wav` (lời đọc). Không đưa vào git |
| `.cache/` | WAV từng câu đã đọc. Không đưa vào git |

## Dựng video

Cần: Node.js ≥ 22.12, ffmpeg (`winget install --id Gyan.FFmpeg -e`), và một lần `npx -y seek2mp4@0.2.9 setup` để tải Electron. Lời đọc dùng khoá Google Cloud của dự án (`AVATAR_TTS_KEY_FILE` hoặc `VERTEX_KEY_FILE` trong `backend/.env`), nên có tính tiền vào project GCP: Chirp3-HD khoảng 30 USD / 1 triệu ký tự, một video 5 phút khoảng 5.000 ký tự. Câu đã đọc được lưu cache, sửa một câu chỉ đọc lại câu đó.

```bash
cd backend/docs/so-do-bao-cao/video
node _lam-video.mjs kich-ban/H3-10-buoi-phong-van.mjs              # ra out/H3-10-buoi-phong-van.mp4
node _lam-video.mjs kich-ban/H3-10-buoi-phong-van.mjs --chi-trang  # chỉ sinh trang HTML + WAV để xem thử
```

Nhiều kịch bản thì ghi liền: `node _lam-video.mjs kich-ban/a.mjs kich-ban/b.mjs`, quay lần lượt. Trên máy này (GPU Intel Iris Xe, 4 nhân, 3 worker, mã hoá QSV) một video 3 phút mất khoảng 4 phút. Ba lỗi đã gặp và cách tránh, cả ba đã đưa vào `_lam-video.mjs`: laptop bật / tắt card NVIDIA theo chế độ nguồn làm seek2mp4 báo "GPU đổi, cần setup lại" (mã 3), nên khi quay bằng CPU thì bỏ bước kiểm đó (`SEEK2MP4_SKIP_SETUP_CHECK=1`, không đổi cài đặt máy); đường GPU mất ngữ cảnh WebGL2 sau vài phút, nên mặc định quay bằng CPU (`SEEK2MP4_BACKEND=cpu`); tuỳ chọn `--audio file.wav` của seek2mp4 làm trang treo lúc tải, nên seek2mp4 chỉ quay hình, ffmpeg ghép tiếng sau.

Sửa code làm lệch số dòng thì video cũ vẫn hiện đoạn code cũ: dựng lại video để trích lại. Trước khi dựng lại, mở trang `--chi-trang` kiểm xem đoạn trích còn đúng chỗ.

## Vì sao chọn seek2mp4

Đã cân nhắc seek2mp4, Playwright (chụp từng khung rồi ghép bằng ffmpeg, hoặc tự quay `recordVideo`), Remotion, Motion Canvas, Manim:

- Nội dung là sơ đồ SVG có sẵn cộng chữ, nên dựng bằng HTML là tự nhiên nhất; không phải vẽ lại sơ đồ như Manim / Motion Canvas.
- seek2mp4 quay trang HTML theo đồng hồ ảo: khung N luôn đúng thời điểm N / fps, nên chấm chạy và camera khớp từng khung với lời đọc. `recordVideo` của Playwright quay thời gian thực, dễ rớt khung; vòng chụp màn hình của Playwright cũng ra cùng kết quả nhưng chậm hơn, và phải tự viết phần seek2mp4 đã có.
- Remotion bắt dựng lại giao diện bằng React và có điều khoản giấy phép riêng cho doanh nghiệp; không cần thiết ở đây.
- Trang theo đúng hợp đồng `window.seek(t)`, nên nếu seek2mp4 có vấn đề vẫn quay được bằng vòng chụp của Playwright mà không sửa trang.

Phần quyết định chất lượng là giọng đọc và độ đúng của kịch bản, không phải công cụ quay. Máy không có giọng Việt nào (Windows chỉ có giọng tiếng Anh), nên dùng Chirp3-HD của Google, cũng là giọng mà người phỏng vấn ảo của dự án đang dùng.
