#!/usr/bin/env bash
# Tác dụng: cài LivePortrait trên VM GPU để DỰNG TRƯỚC các clip trạng thái của người phỏng vấn (nghe, gật đầu,
#   suy nghĩ): từ một ảnh miệng ngậm, lấy chuyển động đầu + chớp mắt từ video điều khiển, giữ nguyên môi.
#   Chạy một lần (idempotent): bash setup_liveportrait.sh. Không chạy lúc phỏng vấn (không tốn GPU khi dùng thật).
#   License: code LivePortrait MIT; model nhận diện mặt InsightFace theo điều khoản riêng (phi thương mại),
#   dùng được cho đồ án, thương mại hoá thì phải thay (vd. MediaPipe). Xem kế hoạch mục 9.
set -euo pipefail
COMMIT=9b294b3   # bản đã thử 07/12/2026
cd ~
[ -d LivePortrait ] || git clone -q https://github.com/KwaiVGI/LivePortrait.git
cd LivePortrait
git fetch -q --depth 50 origin || true
git checkout -q "$COMMIT" 2>/dev/null || git checkout -q -f "$COMMIT"

if [ ! -x venv/bin/python ]; then
  python3 -m venv venv
  venv/bin/pip install -q --upgrade pip
  venv/bin/pip install -q torch==2.3.0 torchvision==0.18.0 --index-url https://download.pytorch.org/whl/cu121
  venv/bin/pip install -q -r requirements_base.txt onnxruntime-gpu==1.18.0 "huggingface_hub[cli]<1"
fi
if [ ! -f pretrained_weights/liveportrait/base_models/warping_module.pth ]; then
  venv/bin/huggingface-cli download KwaiVGI/LivePortrait --local-dir pretrained_weights --exclude "*.git*" "README.md" "docs" >/dev/null
fi

# Vá: thêm animation_region "pose_eyes" = đầu (xoay + dịch) + mắt/lông mày, KHÔNG đụng môi và các cơ mặt khác.
# Bản gốc chỉ cho chọn một vùng ("pose" hoặc "eyes").
git checkout -q -- src/config/argument_config.py src/live_portrait_pipeline.py
sed -i 's/Literal\["exp", "pose", "lip", "eyes", "all"\]/Literal["exp", "pose", "lip", "eyes", "all", "pose_eyes"]/' src/config/argument_config.py
sed -i 's/inf_cfg.animation_region == "pose"/inf_cfg.animation_region in ("pose", "pose_eyes")/g' src/live_portrait_pipeline.py
sed -i 's/elif inf_cfg.animation_region == "eyes":/elif inf_cfg.animation_region in ("eyes", "pose_eyes"):/g' src/live_portrait_pipeline.py
grep -q 'pose_eyes' src/config/argument_config.py
[ "$(grep -c 'pose_eyes' src/live_portrait_pipeline.py)" -ge 4 ]
echo "LIVEPORTRAIT_OK $(git log -1 --format=%h)"
