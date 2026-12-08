# Tác dụng: dựng video nguồn avatar từ MỘT khung neo (miệng ngậm) + chuyển động "thở" rất nhẹ của cả khung (07/12/2026).
#   Thay cho freeze_lower_face.py: dán miệng/cằm lên video Veo đang lắc đầu làm lộ hai đường viền hàm
#   ("miệng như một lớp chồng lên video", chủ dự án phản hồi). Ở đây cả khung biến đổi cứng (phóng nhẹ + dịch
#   vài pixel theo hình sin) nên không có đường ghép; khi nói MuseTalk vẽ miệng trên khuôn mặt đứng yên.
#   Cách dùng (trên VM, thư mục ~/LiveTalking): venv/bin/python still_loop.py <avatar_id_đã_bake> <khung_neo> <out.mp4> [giây=6]
import math
import os
import subprocess
import sys
import tempfile

import cv2
import numpy as np


def main(avatar_id: str, anchor: int, out: str, seconds: float) -> None:
    baked = f"./data/avatars/{avatar_id}/full_imgs"
    names = sorted(os.listdir(baked), key=lambda x: int(os.path.splitext(x)[0]))
    a = cv2.imread(f"{baked}/{names[anchor]}")
    h, w = a.shape[:2]
    n = int(seconds * 25)
    tmp = tempfile.mkdtemp()
    for i in range(n):
        ph = 2 * math.pi * i / n  # một nhịp thở mỗi vòng, đầu và cuối vòng trùng nhau nên lặp không giật
        s = 1.006 + 0.004 * math.sin(ph)  # phóng nhẹ (luôn > 1 để không lộ viền)
        dy = 1.5 * math.sin(ph)
        M = cv2.getRotationMatrix2D((w / 2, h * 0.45), 0, s)
        M[1, 2] += dy
        cv2.imwrite(f"{tmp}/{i:08d}.png", cv2.warpAffine(a, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "25", "-i", f"{tmp}/%08d.png",
                    "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", out], check=True)
    print(f"STILL_OK {n} frames -> {out}")


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3], float(sys.argv[4]) if len(sys.argv) > 4 else 6.0)
