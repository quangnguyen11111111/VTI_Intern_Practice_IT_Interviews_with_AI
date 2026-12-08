# Tác dụng: "ngậm miệng" cho avatar MuseTalk: chạy MuseTalk MỘT LẦN với âm thanh câm trên từng khung hình
#   của avatar, rồi ghi đè full_imgs/ bằng kết quả (bản gốc giữ ở full_imgs_orig/).
#   Lý do: lúc im lặng LiveTalking phát lại nguyên khung hình gốc (không suy luận). Video nguồn do Veo tạo
#   luôn mấp máy môi (đo 07/12/2026), nên người phỏng vấn trông như đang nói khi đang nghe ứng viên.
#   Sau bước này miệng ở mọi khung đều do MuseTalk vẽ theo âm thanh câm; lúc nói, LiveTalking vẫn dán
#   vùng miệng mới lên đúng các khung này nên không ảnh hưởng. Không tốn GPU lúc chạy thật.
#   Ảnh tham chiếu (latents.pt): MuseTalk 1.5 nhận kèm ảnh mặt của từng khung làm "tham chiếu" khi vẽ miệng.
#   Nếu để nguyên latents của video gốc (người đang nói) thì miệng lúc nói bị kéo theo cử động môi gốc,
#   trông như mấp máy bừa. Vì vậy sau khi vẽ miệng ngậm, script tính lại latents từ chính các khung đã ngậm
#   (bản gốc giữ ở latents_orig.pt) và làm lại PASSES vòng, vòng sau dùng latents của vòng trước.
#   Khung neo: mỗi khung vẽ độc lập với tham chiếu riêng nên dáng môi "ngậm" vẫn đổi nhẹ giữa các khung,
#   phát 25 khung/giây trông như mấp máy khi im (đo 07/12/2026). Vì vậy 4 kênh tham chiếu của latents
#   (kênh 4..7; kênh 0..3 là nửa trên khuôn mặt từng khung) được lấy chung từ MỘT khung neo: khung có
#   vùng miệng gần dáng miệng trung vị nhất. Dáng môi thống nhất cả lúc im lẫn lúc nói.
#   Cách dùng (trên VM, thư mục ~/LiveTalking): venv/bin/python bake_silent_frames.py <avatar_id> [passes=2] [anchor=auto|-1|số khung]
#   passes=0: chỉ vẽ miệng ngậm, giữ latents gốc (cách làm cũ ở C1).
import os
import shutil
import sys
from types import SimpleNamespace

import cv2
import numpy as np
import torch

sys.path.insert(0, os.getcwd())
from avatars.audio_features.base_asr import BaseASR  # noqa: E402
from avatars.musetalk_avatar import MuseReal, load_avatar, load_model  # noqa: E402

BATCH = 16
STRIDE_L, STRIDE_R, CHUNK = 10, 10, 320  # giống mặc định LiveTalking: 20ms/khung âm thanh ở 16kHz


def recompute_latents(vae, frames, coords):
    # Giống genavatar.py: cắt theo coords (đã cộng extra_margin), resize 256 LANCZOS, mã hoá bằng VAE
    out = []
    for frame, (x1, y1, x2, y2) in zip(frames, coords):
        crop = cv2.resize(frame[int(y1):int(y2), int(x1):int(x2)], (256, 256), interpolation=cv2.INTER_LANCZOS4)
        out.append(vae.get_latents_for_unet(crop))
    return out


def pick_anchor(frames, coords):
    # Khung có vùng miệng (phần dưới hộp mặt) gần trung vị của cả vòng nhất
    crops = []
    for frame, (x1, y1, x2, y2) in zip(frames, coords):
        x1, y1, x2, y2 = int(x1), int(y1), int(x2), int(y2)
        h, w = y2 - y1, x2 - x1
        m = frame[y1 + int(h * 0.62):y1 + int(h * 0.92), x1 + int(w * 0.2):x2 - int(w * 0.2)]
        crops.append(cv2.cvtColor(cv2.resize(m, (64, 32)), cv2.COLOR_BGR2GRAY).astype(np.float32))
    med = np.median(np.stack(crops), axis=0)
    return int(np.argmin([np.abs(c - med).mean() for c in crops]))


def anchor_ref(latents, a):
    ref = latents[a][:, 4:].clone()
    out = []
    for lat in latents:
        lat = lat.clone()
        lat[:, 4:] = ref
        out.append(lat)
    return out


def main(avatar_id: str, passes: int, anchor: str) -> None:
    root = f"./data/avatars/{avatar_id}"
    full, orig = f"{root}/full_imgs", f"{root}/full_imgs_orig"
    lat_path, lat_orig = f"{root}/latents.pt", f"{root}/latents_orig.pt"
    if os.path.isdir(orig):  # chạy lại: luôn làm từ khung gốc
        shutil.rmtree(full)
        shutil.copytree(orig, full)
    else:
        shutil.copytree(full, orig)
    if os.path.isfile(lat_orig):
        shutil.copyfile(lat_orig, lat_path)
    else:
        shutil.copyfile(lat_path, lat_orig)

    vae, unet, pe, timesteps, audio_processor = load_model()
    frames, masks, coords, mask_coords, latents = load_avatar(avatar_id)
    n = len(frames)

    # Đặc trưng whisper của một đoạn câm, cắt theo đúng cách WhisperASR.run_step làm lúc chạy thật
    silent = np.zeros((STRIDE_L + BATCH * 2 + STRIDE_R) * CHUNK, dtype=np.float32)
    feat = audio_processor.audio2feat(silent)
    chunks = []
    for i in range(BATCH):
        f, _ = BaseASR._get_sliced_feature(None, feature_array=feat, vid_idx=i + STRIDE_L / 2,
                                           audio_feat_win=[2, 3], feature_idx_multiplier=2)
        chunks.append(f.reshape(-1, 384))

    names = sorted(os.listdir(full), key=lambda x: int(os.path.splitext(x)[0]))
    assert len(names) == n, (len(names), n)
    baked = list(frames)
    with torch.no_grad():
        for p in range(max(passes, 1)):
            me = SimpleNamespace(batch_size=BATCH, input_latent_list_cycle=latents, unet=unet, pe=pe,
                                 timesteps=timesteps, vae=vae, frame_list_cycle=frames, coord_list_cycle=coords,
                                 mask_list_cycle=masks, mask_coords_list_cycle=mask_coords)
            for start in range(0, n, BATCH):
                pred = MuseReal.inference_batch(me, start, chunks)
                for k, res in enumerate(pred):
                    idx = start + k
                    if idx >= n:
                        break
                    baked[idx] = MuseReal.paste_back_frame(me, res, idx)
            if passes > 0:
                latents = recompute_latents(vae, baked, coords)
                a = -1 if anchor == "-1" else (pick_anchor(baked, coords) if anchor == "auto" else int(anchor))
                if a >= 0:
                    latents = anchor_ref(latents, a)
                print(f"pass {p + 1}: latents tính lại từ khung đã ngậm miệng, khung neo {a}")
        for idx in range(n):
            cv2.imwrite(f"{full}/{names[idx]}", baked[idx])
        if passes > 0:
            torch.save(latents, lat_path)
    print(f"SILENT_FRAMES_OK {avatar_id} {n}/{n} passes={passes}")


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2, sys.argv[3] if len(sys.argv) > 3 else "auto")
