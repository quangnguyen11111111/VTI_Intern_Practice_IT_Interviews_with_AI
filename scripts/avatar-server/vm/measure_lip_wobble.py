# Tác dụng: đo độ "mấp máy" của môi trong vòng khung lúc im của avatar LiveTalking (07/12/2026): canh 2 khung liền
#   nhau theo affine (ECC) vùng mắt-mũi để trừ chuyển động đầu (cả xoay), rồi đo vùng môi khác nhau bao nhiêu.
#   Mốc 07/12: video Veo đang nói 7,72 | C1 3,98 | một khung + thở 0,25 | LivePortrait A1 1,34.
#   Cách dùng (trên VM, ~/LiveTalking): venv/bin/python measure_lip_wobble.py <avatar_id>[:thư_mục_khung] ...
import cv2, numpy as np, os, pickle, sys
def run(d, sub):
    coords = pickle.load(open(f"{d}/coords.pkl", "rb"))
    names = sorted(os.listdir(f"{d}/{sub}"), key=lambda x: int(x.split('.')[0]))
    x1, y1, x2, y2 = [int(v) for v in coords[0]]; h, w = y2 - y1, x2 - x1
    mask = np.zeros((720, 1280), np.uint8); mask[y1 + int(h*0.2):y1 + int(h*0.6), x1 + int(w*0.15):x2 - int(w*0.15)] = 255
    lips = lambda g: g[y1 + int(h*0.65):y1 + int(h*0.88), x1 + int(w*0.28):x1 + int(w*0.72)]
    prev = None; out = []
    for n in names:
        g = cv2.cvtColor(cv2.imread(f"{d}/{sub}/{n}"), cv2.COLOR_BGR2GRAY).astype(np.float32)
        if prev is not None:
            M = np.eye(2, 3, dtype=np.float32)
            try:
                _, M = cv2.findTransformECC(prev, g, M, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 60, 1e-5), mask, 5)
            except cv2.error:
                pass
            ga = cv2.warpAffine(g, M, (1280, 720), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP)
            out.append(np.abs(lips(ga) - lips(prev)).mean())
        prev = g
    return np.mean(out), np.percentile(out, 95)
import sys as _s
for arg in _s.argv[1:]:
    a, _, sub = arg.partition(":")
    m, p = run(f"data/avatars/{a}", sub or "full_imgs"); print(f"{a}/{sub or 'full_imgs'}: môi TB {m:.2f} p95 {p:.2f}")
