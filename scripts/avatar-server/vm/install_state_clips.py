# Tác dụng: cài clip trạng thái (do make_state_clips.py dựng) vào avatar LiveTalking (A2, 07/12/2026):
#   data/avatars/<id>/states/<tên>/00000000.png..., WAV câm cho từng clip và states.json theo định dạng
#   "custom_config" của LiveTalking (audiotype, imgpath, audiopath). run_livetalking.py tự nạp states.json khi mở phiên.
#   LiveTalking chỉ đổi sang clip trạng thái nếu clip có âm thanh; hết âm thanh thì tự quay về vòng im (= clip nghe):
#     nod   (audiotype 3): WAV câm dài đúng bằng clip → gật một lần rồi tự về nghe
#     think (audiotype 2): WAV câm THINK_MAX_S giây (mặc định 60) → lặp xuôi-ngược tới khi backend đổi trạng thái
#   Cách dùng (trên VM, ~/LiveTalking): venv/bin/python install_state_clips.py <avatar_id> <thư_mục_clip>
import json
import os
import shutil
import sys
import wave

import cv2

FPS = 25  # LiveTalking phát 25 khung/giây (20 ms âm thanh × 2 mỗi khung)
RATE = 16000
THINK_MAX_S = float(os.environ.get("THINK_MAX_S", "60"))
CLIPS = [("think", 2, None), ("nod", 3, "clip")]  # (tên, audiotype, độ dài âm thanh: None = THINK_MAX_S, "clip" = bằng clip)


def silent_wav(path, seconds):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"\x00\x00" * int(RATE * seconds))


def main(avatar_id, clip_dir):
    root = f"./data/avatars/{avatar_id}/states"
    shutil.rmtree(root, ignore_errors=True)
    os.makedirs(root)
    config = []
    for name, audiotype, length in CLIPS:
        img_dir = f"{root}/{name}"
        os.makedirs(img_dir)
        cap = cv2.VideoCapture(f"{clip_dir}/{name}.mp4")
        n = 0
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            cv2.imwrite(f"{img_dir}/{n:08d}.png", frame)
            n += 1
        if n == 0:
            raise SystemExit(f"không đọc được {clip_dir}/{name}.mp4")
        wav = f"{root}/{name}.wav"
        silent_wav(wav, n / FPS if length == "clip" else THINK_MAX_S)
        config.append({"audiotype": audiotype, "imgpath": img_dir, "audiopath": wav})
        print(f"STATE_OK {name} audiotype={audiotype} frames={n}")
    with open(f"{root}/states.json", "w", encoding="utf-8") as f:
        json.dump(config, f)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
