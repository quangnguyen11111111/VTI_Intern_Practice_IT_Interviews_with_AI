# avatars: ảnh / video nguồn của người phỏng vấn ảo

| File | Tác dụng |
|---|---|
| `interviewer_lead_m.png` | **Mặc định từ 07/12/2026** (Ditto). Ảnh người phỏng vấn nam ~cuối 40 tuổi, vai trưởng nhóm kỹ thuật, **hư cấu, do AI tạo**, không phải người thật |
| `interviewer_f.mp4` | Video nguồn của avatar LiveTalking `interviewer_f` (mặc định cũ, dùng với `AVATAR_RENDERER=livetalking`). Người phỏng vấn nữ **hư cấu, do AI tạo** |

## Nguồn gốc `interviewer_lead_m.png` (07/12/2026)

- Theo yêu cầu chủ dự án: người phỏng vấn nam lớn tuổi, vai trưởng nhóm, để buổi luyện giống phỏng vấn thật.
- Tạo bằng **Gemini 2.5 Flash Image** (`gemini-2.5-flash-image`, Vertex AI, project GCP của đồ án; project không có quyền dùng Imagen). Script: `e2e-insights/gpu-bench/image-gen.mjs`. Ảnh 1344×768, có watermark ẩn SynthID.
- Prompt (tóm tắt): "A fictional Vietnamese man in his late 40s working as a senior engineering lead…, slight warm closed-lip smile, mouth closed, looking straight into the camera, video call framing, meeting room softly blurred, no text, no logos".
- Chọn bản `m2_0` trong 5 ảnh (`e2e-insights/gpu-bench/lead-m/`); bỏ ảnh hở răng. Ditto cần ảnh **ngậm miệng, mắt mở**; hơi mỉm cười làm nét mặt cả buổi ấm hơn (Ditto giữ biểu cảm theo ảnh nguồn, đo 07/12/2026).
- Cài lên VM: `bash avatar-server.sh set-face avatars/interviewer_lead_m.png interviewer_lead_m` (cắt 1280×720, lưu `~/ditto/avatars/`, đã có trong image).
- Giọng đọc đi kèm: `vi-VN-Chirp3-HD-Charon` / `en-US-Chirp3-HD-Charon` (giọng nam, mặc định `AVATAR_TTS_VOICE_*`).

## Nguồn gốc `interviewer_f.mp4` (07/12/2026)

- Tạo bằng **Veo 3.1** (`veo-3.1-generate-001`) trên Vertex AI, project GCP của đồ án. Video 8 giây, 1280×720, không có âm thanh. Google gắn watermark ẩn SynthID vào video.
- Prompt (tóm tắt): "A fictional Vietnamese woman in her early 30s working as a tech recruiter…, medium close-up, looking straight into the lens, quiet living portrait, mouth closed…". `negativePrompt`: talking, open mouth, logo, text…
- Chọn bản này trong 10 video tạo ra (2 người × 3 lần), vì mặt rõ, camera đứng yên, không có chữ hay biểu tượng lạ.
- Avatar tạo bằng lệnh:
  ```bash
  bash avatar-server.sh make-avatar avatars/interviewer_f.mp4 interviewer_f
  ```
  - Dùng cả 8 giây, ra 192 khung hình.
  - Sau đó tự chạy `vm/bake_silent_frames.py` (vẽ miệng ngậm, chọn khung neo) rồi `vm/still_loop.py` (dựng vòng lúc im từ một khung neo + chuyển động "thở", tạo avatar lại). Khung neo của `interviewer_f`: **24** (`AVATAR_ANCHOR=24`; khung tự chọn số 7 rơi vào lúc chớp mắt).
  - Lý do: dù prompt dặn ngậm miệng, Veo vẫn cho người trong video mấp máy môi, mà lúc im lặng LiveTalking phát nguyên khung gốc. Chỉ vẽ lại miệng thì môi vẫn rung nhẹ và ảnh tham chiếu của MuseTalk kéo miệng theo video gốc khi nói (đo ở nhật ký mục "CALL-1 đồng bộ môi").
- Giao diện phải ghi rõ "Người phỏng vấn do AI tạo".

Quy tắc: **không** dùng video người thật nếu không có giấy đồng ý của chính người đó, kể cả video công khai trên mạng.
