#!/bin/bash
# Tác dụng: startup-script của VM GPU (Google Cloud tự chạy bằng root mỗi lần máy khởi động).
#   1) Lấy các file run_livetalking.py / ditto_server.py / warmup.py / idle_watch.sh và cấu hình từ metadata của VM
#      (avatar-server.sh gửi lên lúc tạo VM, nên sửa script không cần dựng lại image).
#   2) Trả thư viện aiortc về bản gốc (bản vá DTLS nằm trong run_livetalking.py).
#   3) Cấu hình + chạy coturn (TURN) theo IP ngoài hiện tại của VM.
#   4) Chạy server người phỏng vấn bằng systemd (tự khởi động lại khi lỗi), làm nóng. Bộ tự tắt (idle_watch.sh) bật ngay sau bước 1, trước mọi lối thoát lỗi.
#      metadata "renderer": ditto (mặc định từ 07/12/2026, vm/ditto_server.py, ảnh ~/ditto/avatars/<avatar-id>.png)
#      hoặc livetalking (LiveTalking + MuseTalk, avatar ~/LiveTalking/data/avatars/<avatar-id>). Cả hai cùng API, cổng 8010;
#      unit systemd giữ tên "livetalking" cho cả hai (lệnh logs / bake-image của avatar-server.sh dùng tên này).
#   Log: sudo journalctl -u livetalking -f   |   /var/log/avatar-startup.log
exec >> /var/log/avatar-startup.log 2>&1
echo "=== startup $(date -u +%FT%TZ)"

MD=http://metadata.google.internal/computeMetadata/v1
meta() { curl -sf -H "Metadata-Flavor: Google" "$MD/instance/attributes/$1"; }
APP_USER=bench
APP_HOME=/home/$APP_USER
OPT=/opt/avatar-server
mkdir -p "$OPT"
rm -f "$OPT/READY"   # cờ "đã sẵn sàng" của lần khởi động trước

for f in run_livetalking.py ditto_server.py warmup.py idle_watch.sh; do
  key=$(echo "$f" | tr '_.' '--')           # run_livetalking.py -> run-livetalking-py
  meta "$key" > "$OPT/$f" || echo "THIẾU metadata $key"
done
chmod +x "$OPT/idle_watch.sh"

AVATAR_ID=$(meta avatar-id || echo interviewer_f)
RENDERER=$(meta renderer || echo livetalking)   # VM tạo từ bản script cũ không có metadata này
BATCH_SIZE=$(meta lt-batch-size || echo 16)
IDLE_MINUTES=$(meta idle-minutes || echo 30)
TURN_PASSWORD=$(meta turn-password || true)
API_TOKEN=$(meta api-token || true)   # backend gửi trong header X-Avatar-Token (C3)
EXT_IP=$(curl -sf -H "Metadata-Flavor: Google" "$MD/instance/network-interfaces/0/access-configs/0/external-ip")
INT_IP=$(curl -sf -H "Metadata-Flavor: Google" "$MD/instance/network-interfaces/0/ip")
echo "renderer=$RENDERER avatar=$AVATAR_ID batch=$BATCH_SIZE idle=$IDLE_MINUTES ext=$EXT_IP int=$INT_IP"

# Bật bộ tự tắt NGAY, trước mọi lối thoát "exit 1" bên dưới (thiếu ảnh / server không lên / làm nóng lỗi).
# Trước 08/12/2026 dòng này nằm cuối script: server crash thì script thoát sớm, bộ tự tắt không bao giờ chạy
# (VM chạy ~5 giờ). Server không trả lời quá DOWN_MINUTES phút liên tục thì idle_watch tự tắt máy.
pkill -f "[i]dle_watch.sh"
IDLE_MINUTES=$IDLE_MINUTES nohup "$OPT/idle_watch.sh" >> /var/log/avatar-idle.log 2>&1 &

# 2) aiortc về bản gốc nếu trước đây từng sửa tay (bước C0)
SITE=$(sudo -u $APP_USER $APP_HOME/LiveTalking/venv/bin/python -c "import aiortc,os;print(os.path.dirname(aiortc.__file__))")
if [ -f "$APP_HOME/rtcpeerconnection.py.orig" ]; then
  cp "$APP_HOME/rtcpeerconnection.py.orig" "$SITE/rtcpeerconnection.py" && echo "aiortc restored"
fi

# 3) TURN (cho mạng chặn UDP trực tiếp). Chỉ bật khi có mật khẩu trong metadata.
if [ -n "$TURN_PASSWORD" ]; then
  cat > /etc/turnserver.conf <<EOF
listening-port=3478
external-ip=$EXT_IP/$INT_IP
realm=livetalking
lt-cred-mech
user=demo:$TURN_PASSWORD
fingerprint
min-port=49152
max-port=65535
no-cli
no-tls
no-dtls
allow-loopback-peers
allowed-peer-ip=$INT_IP
log-file=/var/log/turn.log
EOF
  pkill turnserver; turnserver -c /etc/turnserver.conf -o && echo "coturn started"
fi

# 4) Server người phỏng vấn qua systemd. Token để trong file chỉ root đọc được (không ghi vào unit file).
umask 077; echo "LT_API_TOKEN=$API_TOKEN" > "$OPT/lt.env"; umask 022
[ -n "$API_TOKEN" ] || echo "CẢNH BÁO: không có api-token, LiveTalking không kiểm token"
if [ "$RENDERER" = "ditto" ]; then
  FACE="$APP_HOME/ditto/avatars/$AVATAR_ID.png"
  if [ ! -f "$FACE" ]; then
    echo "THIẾU ảnh $FACE (cài bằng: avatar-server.sh set-face <ảnh.png> $AVATAR_ID)"
    echo "missing face $AVATAR_ID" > "$OPT/FAILED"; exit 1
  fi
  WORKDIR=$APP_HOME/ditto
  EXEC="$APP_HOME/ditto/venv/bin/python $OPT/ditto_server.py --source $FACE --ditto_home $APP_HOME/ditto --trt_dir $APP_HOME/ditto/checkpoints/ditto_trt_l4"
else
  WORKDIR=$APP_HOME/LiveTalking
  EXEC="$APP_HOME/LiveTalking/venv/bin/python $OPT/run_livetalking.py --transport webrtc --model musetalk --avatar_id $AVATAR_ID --batch_size $BATCH_SIZE --stun stun:stun.l.google.com:19302"
fi
cat > /etc/systemd/system/livetalking.service <<EOF
[Unit]
Description=Avatar server ($RENDERER)
After=network-online.target
[Service]
User=$APP_USER
WorkingDirectory=$WORKDIR
EnvironmentFile=$OPT/lt.env
ExecStart=$EXEC
Restart=on-failure
RestartSec=5
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl restart livetalking

rm -f "$OPT/FAILED"
up=""
for i in $(seq 1 90); do
  if curl -sf --max-time 3 http://127.0.0.1:8010/api/admin/sessions >/dev/null; then up=1; break; fi
  sleep 2
done
if [ -z "$up" ]; then
  echo "LiveTalking KHÔNG lên sau 180s"; journalctl -u livetalking -n 20 --no-pager
  echo "livetalking not up" > "$OPT/FAILED"; exit 1
fi
echo "livetalking up after ~$((i*2))s"
if ! sudo -u $APP_USER bash -c "cd $APP_HOME/LiveTalking && venv/bin/python $OPT/warmup.py"; then
  echo "warmup failed" > "$OPT/FAILED"; exit 1
fi
touch "$OPT/READY"

echo "=== startup done $(date -u +%FT%TZ)"
