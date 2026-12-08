# Tác dụng: dựng trước các clip trạng thái của người phỏng vấn bằng LivePortrait (bước A1, 07/12/2026).
#   Nguồn: MỘT ảnh miệng ngậm, mắt mở (khung neo). Chuyển động lấy từ template LivePortrait trích từ video Veo
#   (chớp mắt + đầu của chính người đó), sửa lại góc đầu cho từng trạng thái; chỉ đụng đầu + mắt (vùng "pose_eyes",
#   bản vá trong setup_liveportrait.sh), môi giữ nguyên như ảnh nguồn.
#     listen: đầu của Veo giảm còn LISTEN_POSE_GAIN (mặc định 0,4), 12 giây; mắt mở như ảnh nguồn, chỉ chèn
#             một cái chớp mắt thật (cắt từ Veo) ở các mốc cách nhau không đều 2,5–5,5 giây. Người trong video Veo
#             chớp ~86 lần/phút và hay nheo mắt khi nói (đo 07/12/2026), chép nguyên thì trông bồn chồn/buồn ngủ.
#     nod:    gật một lần (~1,2 giây), đầu và cuối ở tư thế gốc
#     think:  quay nhẹ sang bên + ngước lên, giữ, rồi về (~3 giây)
#   Cách dùng (trên VM, thư mục ~/LivePortrait, venv của LivePortrait):
#     venv/bin/python make_state_clips.py <ảnh_neo.png> <template_veo.pkl> <thư_mục_ra>
#   Template có sẵn sau khi chạy inference.py một lần với video Veo (file .pkl cạnh video).
import math
import os
import pickle
import subprocess
import sys

import numpy as np
import torch
from scipy.spatial.transform import Rotation

sys.path.insert(0, os.getcwd())
from src.utils.camera import get_rotation_matrix  # noqa: E402

LISTEN_POSE_GAIN = float(os.environ.get("LISTEN_POSE_GAIN", "0.4"))
NOD_DEG = float(os.environ.get("NOD_DEG", "7"))
EYE_IDX = [11, 13, 15, 16, 18]  # các điểm mắt/lông mày LivePortrait dùng cho vùng "eyes"
BLINK_SRC = list(range(33, 44))  # một lần chớp trọn vẹn trong video Veo (độ mở mắt 0,39 → 0,01 → 0,33)
LISTEN_BLINKS_S = [1.4, 4.6, 7.3, 10.9]  # khoảng cách 3,2 / 2,7 / 3,6 giây, phát xuôi-ngược nên càng không đều


def rot(pitch=0.0, yaw=0.0, roll=0.0):
    t = lambda v: torch.tensor([v], dtype=torch.float32)  # noqa: E731
    return get_rotation_matrix(t(pitch), t(yaw), t(roll)).numpy().astype(np.float32)  # (1,3,3)


def damped(motion, gain):
    """Đầu của template giảm theo gain: thu nhỏ góc xoay tương đối (trục-góc) và độ dịch so với khung đầu."""
    r0, t0 = motion[0]["R"][0], motion[0]["t"]
    out = []
    for m in motion:
        rel = m["R"][0] @ r0.T
        rel_d = Rotation.from_rotvec(Rotation.from_matrix(rel).as_rotvec() * gain).as_matrix()
        n = dict(m)
        n["R"] = (rel_d @ r0)[None].astype(np.float32)
        n["t"] = (t0 + (m["t"] - t0) * gain).astype(np.float32)
        out.append(n)
    return out


def stretch(motion, n):
    """Kéo dài bằng cách nối xuôi rồi ngược (không giật ở điểm nối)."""
    cyc = motion + motion[-2:0:-1]
    return [cyc[i % len(cyc)] for i in range(n)]


def eyes_with_blinks(motion, tpl_motion, blink_frames):
    """Mắt mở như khung đầu của template (độ lệch 0 → mắt của ảnh nguồn), trừ các lần chớp chèn vào."""
    base = tpl_motion[0]["exp"]
    out = []
    for i, m in enumerate(motion):
        n = dict(m)
        exp = m["exp"].copy()
        exp[:, EYE_IDX, :] = base[:, EYE_IDX, :]
        for b in blink_frames:
            k = i - b
            if 0 <= k < len(BLINK_SRC):
                exp[:, EYE_IDX, :] = tpl_motion[BLINK_SRC[k]]["exp"][:, EYE_IDX, :]
        n["exp"] = exp
        out.append(n)
    return out


def with_extra_pose(motion, angles):
    """Ghép thêm góc (pitch, yaw, roll) cho từng khung lên tư thế đã có."""
    out = []
    for m, (p, y, r) in zip(motion, angles):
        n = dict(m)
        n["R"] = (rot(p, y, r)[0] @ m["R"][0])[None].astype(np.float32)
        out.append(n)
    return out


def ease(x):
    return 0.5 - 0.5 * math.cos(math.pi * min(max(x, 0.0), 1.0))


def save(tpl, motion, path):
    d = dict(tpl)
    d["motion"] = motion
    d["n_frames"] = len(motion)
    for k in ("c_eyes_lst", "c_lip_lst"):
        if k in tpl:
            d[k] = [tpl[k][i % len(tpl[k])] for i in range(len(motion))]
    pickle.dump(d, open(path, "wb"))


def main(anchor, tpl_path, out_dir):
    tpl = pickle.load(open(tpl_path, "rb"))
    fps = tpl.get("output_fps", 24)
    calm = damped(tpl["motion"], LISTEN_POSE_GAIN)
    os.makedirs(out_dir, exist_ok=True)
    listen = stretch(calm, int(12 * fps))
    clips = {"listen": eyes_with_blinks(listen, tpl["motion"], [int(t * fps) for t in LISTEN_BLINKS_S])}
    calm = eyes_with_blinks(calm, tpl["motion"], [])

    n = int(1.2 * fps)  # gật đầu: cúi rồi ngẩng, đường cong sin
    clips["nod"] = with_extra_pose(calm[:n], [(NOD_DEG * math.sin(math.pi * i / (n - 1)), 0, 0) for i in range(n)])

    n = int(3.0 * fps)  # suy nghĩ: 0,6 giây quay đi, giữ 1,6 giây, 0,8 giây quay về
    a = []
    for i in range(n):
        s = i / fps
        k = ease(s / 0.6) if s < 0.6 else (1.0 if s < 2.2 else 1.0 - ease((s - 2.2) / 0.8))
        a.append((-4 * k, 9 * k, 1.5 * k))
    think = eyes_with_blinks(damped(tpl["motion"], LISTEN_POSE_GAIN)[40:40 + n], tpl["motion"], [int(1.3 * fps)])
    clips["think"] = with_extra_pose(think, a)  # một lần chớp lúc đang quay đi

    for name, motion in clips.items():
        p = f"{out_dir}/{name}.pkl"
        save(tpl, motion, p)
        subprocess.run([sys.executable, "inference.py", "-s", anchor, "-d", p, "-o", f"{out_dir}/{name}",
                        "--animation_region", "pose_eyes"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        src = f"{out_dir}/{name}/{os.path.splitext(os.path.basename(anchor))[0]}--{name}.mp4"
        os.replace(src, f"{out_dir}/{name}.mp4")
        print(f"CLIP_OK {name} {len(motion)} frames -> {out_dir}/{name}.mp4")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
