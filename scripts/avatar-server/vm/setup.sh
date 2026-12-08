#!/bin/bash
# Tác dụng: cài từ đầu môi trường cho VM GPU (chạy 1 lần khi dựng image, user "bench", ~30 phút).
#   - MuseTalk (torch 2.0.1 cu118 + mmcv/mmpose + face_recognition): CHỈ dùng để tạo avatar (genavatar).
#   - LiveTalking (torch 2.9.1 cu128 + aiortc): chạy thật. Thư mục models/ dùng chung với MuseTalk.
#   - coturn: TURN server cho mạng chặn UDP.
#   Đã sửa các lỗi gặp ở bước đo (07/12/2026): huggingface-cli bị bỏ, "gdown --id" không còn,
#   chumpy build lỗi, dlib tự biên dịch lỗi (dùng dlib-bin).
#   Phiên bản đã thử: MuseTalk @ main 12/2026, LiveTalking 60647d8, image common-cu129-ubuntu-2204-nvidia-580.
set -ex
sudo apt-get update -qq
sudo apt-get install -y -qq ffmpeg python3-venv git coturn >/dev/null
sudo systemctl disable --now coturn || true   # startup.sh tự chạy coturn với cấu hình theo IP hiện tại

# ---- 1) MuseTalk: tạo avatar ----
cd ~ && [ -d MuseTalk ] || git clone -q https://github.com/TMElyralab/MuseTalk
cd ~/MuseTalk
python3 -m venv venv && source venv/bin/activate
pip install -q -U pip wheel setuptools
pip install -q torch==2.0.1 torchvision==0.15.2 torchaudio==2.0.2 --index-url https://download.pytorch.org/whl/cu118
pip install -q -r requirements.txt
pip install -q -U openmim "huggingface_hub==0.25.2" gdown
mim install -q mmengine
mim install -q "mmcv==2.0.1"
mim install -q "mmdet==3.1.0"
pip install -q chumpy --no-build-isolation
mim install -q "mmpose==1.1.0"
pip install -q dlib-bin face_recognition_models
pip install -q --no-deps face_recognition
mkdir -p models/musetalk models/musetalkV15 models/syncnet models/dwpose models/face-parse-bisent models/sd-vae models/whisper
python - <<'PY'
from huggingface_hub import hf_hub_download
for repo, f, d in [
    ("TMElyralab/MuseTalk", "musetalk/musetalk.json", "models"),
    ("TMElyralab/MuseTalk", "musetalk/pytorch_model.bin", "models"),
    ("TMElyralab/MuseTalk", "musetalkV15/musetalk.json", "models"),
    ("TMElyralab/MuseTalk", "musetalkV15/unet.pth", "models"),
    ("stabilityai/sd-vae-ft-mse", "config.json", "models/sd-vae"),
    ("stabilityai/sd-vae-ft-mse", "diffusion_pytorch_model.bin", "models/sd-vae"),
    ("openai/whisper-tiny", "config.json", "models/whisper"),
    ("openai/whisper-tiny", "pytorch_model.bin", "models/whisper"),
    ("openai/whisper-tiny", "preprocessor_config.json", "models/whisper"),
    ("yzd-v/DWPose", "dw-ll_ucoco_384.pth", "models/dwpose"),
]:
    print("DL", hf_hub_download(repo, f, local_dir=d))
PY
gdown -q 154JgKpzCPW82qINcVieuPH3fZ2e0P812 -O models/face-parse-bisent/79999_iter.pth
curl -sL https://download.pytorch.org/models/resnet18-5c106cde.pth -o models/face-parse-bisent/resnet18-5c106cde.pth
python -c "import torch,mmpose,face_recognition;print('MUSETALK_OK',torch.__version__,torch.cuda.is_available())"
deactivate

# ---- 2) LiveTalking: chạy thật ----
cd ~ && [ -d LiveTalking ] || git clone -q https://github.com/lipku/LiveTalking
cd ~/LiveTalking && git checkout -q 60647d8
python3 -m venv venv && source venv/bin/activate
pip install -q -U pip wheel setuptools
pip install -q torch==2.9.1 torchvision==0.24.1 torchaudio==2.9.1 --index-url https://download.pytorch.org/whl/cu128
pip install -q -r requirements.txt
rm -rf models && ln -s ~/MuseTalk/models models
python -c "import torch,aiortc;print('LIVETALKING_OK',torch.__version__,torch.cuda.is_available())"
echo SETUP_DONE
