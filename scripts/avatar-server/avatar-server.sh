#!/bin/bash
# Tác dụng: điều khiển VM GPU chạy người phỏng vấn ảo trên Google Cloud: Ditto (mặc định, từ 07/12/2026)
#   hoặc LiveTalking + MuseTalk (AVATAR_RENDERER=livetalking).
#   GPU chỉ bật khi code/demo. Từ 08/12/2026 (AVATAR-1) là MỘT VM cố định: "start" lần đầu tạo VM từ image, các lần sau
#   chỉ bật lại máy đó; "stop" DỪNG máy (giữ đĩa + IP tĩnh, chỉ tốn tiền đĩa); "destroy" mới xoá hẳn. Trang admin
#   /admin/avatar-server bật/tắt đúng máy này qua Compute Engine API.
#   Chạy trên máy dev bằng Git Bash/Linux, cần gcloud đã đăng nhập. Xem README.md cùng thư mục.
#
#   bash avatar-server.sh start [dev|demo]   dev = spot (rẻ, có thể bị thu hồi), demo = standard (không bị thu hồi)
#   bash avatar-server.sh stop               dừng VM (giữ đĩa; bật lại bằng start hoặc nút Bật trên trang admin)
#   bash avatar-server.sh destroy            xoá hẳn VM (lần start sau tạo lại từ image)
#   bash avatar-server.sh status             trạng thái VM, IP, số phiên
#   bash avatar-server.sh allow-ip           mở firewall cho IP công khai hiện tại của máy này
#   bash avatar-server.sh logs               xem log khởi động + LiveTalking
#   bash avatar-server.sh reload             đẩy bản mới của vm/* lên VM đang chạy và khởi động lại LiveTalking
#   bash avatar-server.sh ssh [lệnh]         SSH vào VM
#   bash avatar-server.sh keep <phút>        giữ máy không tự tắt trong <phút> (tối đa 240) khi làm việc không có tiếng nói
#   bash avatar-server.sh set-face <ảnh.png> <avatar_id>   cài ảnh người phỏng vấn cho Ditto trên VM đang chạy (cắt 1280x720)
#   bash avatar-server.sh make-avatar <video.mp4> <avatar_id> [từ_giây đến_giây]   tạo avatar MuseTalk trên VM đang chạy
#                                            (cắt 1 đoạn nếu có 2 tham số cuối; luôn vẽ lại miệng ngậm cho lúc im lặng)
#   bash avatar-server.sh bake-image         chụp đĩa VM thành image mới (họ "livetalking") rồi xoá VM
#   bash avatar-server.sh build-image        dựng image từ đầu bằng vm/setup.sh (~40 phút)
#   bash avatar-server.sh make-admin-sa      (AVATAR-1) tạo service account riêng cho backend (chỉ quyền xem/bật/tắt VM)
set -euo pipefail

PROJECT="${AVATAR_GCP_PROJECT:-gen-lang-client-0525065637}"
REGION="${AVATAR_GCP_REGION:-asia-southeast1}"
# Thử lần lượt các zone: GPU L4 (nhất là spot) hay hết hàng theo từng zone (gặp 07/12/2026)
ZONES="${AVATAR_GCP_ZONES:-asia-southeast1-b asia-southeast1-a asia-southeast1-c}"
BUILD_ZONE="${ZONES%% *}"
VM="${AVATAR_VM_NAME:-livetalking}"
MACHINE="${AVATAR_MACHINE_TYPE:-g2-standard-8}"
IMAGE_FAMILY="livetalking"
ADDRESS="livetalking-ip"                   # IP tĩnh: backend/firewall không phải đổi mỗi lần bật
FIREWALL="livetalking-dev"
AVATAR_ID="${AVATAR_ID:-interviewer_lead_m}"   # người phỏng vấn hư cấu do AI tạo, xem avatars/README.md
RENDERER="${AVATAR_RENDERER:-ditto}"          # ditto | livetalking (interviewer_f là avatar LiveTalking)
IDLE_MINUTES="${AVATAR_IDLE_MINUTES:-30}"
MAX_RUN="${AVATAR_MAX_RUN:-6h}"            # chốt chặn cuối: VM tự DỪNG sau thời gian này (tính từ lần bật)
SSH_USER=bench
CONF_DIR="$HOME/.config/avatar-server"     # nằm ngoài repo: khoá SSH + mật khẩu TURN + token API
SSH_KEY="$CONF_DIR/id_ed25519"
TURN_PASS_FILE="$CONF_DIR/turn-password"
API_TOKEN_FILE="$CONF_DIR/api-token"       # backend gửi trong header X-Avatar-Token (AVATAR_SERVER_TOKEN)
ADMIN_SA="avatar-vm-admin"                 # AVATAR-1: service account của backend
ADMIN_ROLE="avatarVmController"            # vai trò tự định nghĩa, chỉ các quyền dưới đây
ADMIN_SA_KEY="$CONF_DIR/avatar-vm-admin.json"

HERE="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"

# gcloud: trên Windows/Git Bash phải gọi gcloud.cmd (bản "gcloud" không có .cmd cần python riêng)
if [ -z "${GCLOUD:-}" ]; then
  WIN_GCLOUD="${LOCALAPPDATA:-}/Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd"
  if [ -n "${LOCALAPPDATA:-}" ] && [ -f "$WIN_GCLOUD" ]; then GCLOUD="$WIN_GCLOUD"; else GCLOUD=gcloud; fi
fi
gc() { "$GCLOUD" --project="$PROJECT" "$@"; }

ensure_local_secrets() {
  mkdir -p "$CONF_DIR"
  [ -f "$SSH_KEY" ] || ssh-keygen -t ed25519 -N "" -C avatar-server -f "$SSH_KEY" -q
  [ -f "$TURN_PASS_FILE" ] || openssl rand -hex 16 > "$TURN_PASS_FILE"
  [ -f "$API_TOKEN_FILE" ] || openssl rand -hex 24 > "$API_TOKEN_FILE"
  # gcloud.cmd trên Windows cần đường dẫn kiểu C:/... trong tham số dạng key=path
  CONF_DIR_ARG="$(cd "$CONF_DIR" && (pwd -W 2>/dev/null || pwd))"
}
ssh_opts() { echo "-i $SSH_KEY -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o ConnectTimeout=15"; }
static_ip() { gc compute addresses describe "$ADDRESS" --region="$REGION" --format="value(address)" 2>/dev/null || true; }
vm_zone() { gc compute instances list --filter="name=($VM)" --format="value(zone.basename())" 2>/dev/null | head -1; }
vm_status() { gc compute instances list --filter="name=($VM)" --format="value(status)" 2>/dev/null | head -1; }
vm_ssh() { local ip; ip=$(static_ip); ssh $(ssh_opts) "$SSH_USER@$ip" "$@"; }

ensure_address() {
  if [ -z "$(static_ip)" ]; then
    echo "Tạo IP tĩnh $ADDRESS ..."
    gc compute addresses create "$ADDRESS" --region="$REGION" >/dev/null
  fi
}

cmd_allow_ip() {
  local myip vmip ranges
  myip=$(curl -s https://api.ipify.org)
  vmip=$(static_ip)
  ranges="$myip/32"; [ -n "$vmip" ] && ranges="$ranges,$vmip/32"
  # tcp:8010 = API + signaling LiveTalking, tcp:3478 = TURN qua TCP, udp = media WebRTC + TURN
  if gc compute firewall-rules describe "$FIREWALL" >/dev/null 2>&1; then
    gc compute firewall-rules update "$FIREWALL" --rules=tcp:8010,tcp:3478,udp:1024-65535 --source-ranges="$ranges" >/dev/null
  else
    gc compute firewall-rules create "$FIREWALL" --network=default --direction=INGRESS --action=ALLOW \
      --rules=tcp:8010,tcp:3478,udp:1024-65535 --source-ranges="$ranges" --target-tags=livetalking >/dev/null
  fi
  echo "Firewall $FIREWALL mở cho IP hiện tại của máy này (+ IP của VM)."
}

image_args() {
  if [ -n "$(gc compute images describe-from-family "$IMAGE_FAMILY" --format='value(name)' 2>/dev/null || true)" ]; then
    echo "--image-family=$IMAGE_FAMILY"
  else
    # image C0 cũ đã xoá 07/12/2026: chưa có image nào trong họ thì phải build-image trước
    echo "Chưa có image họ $IMAGE_FAMILY: chạy build-image (rồi make-avatar/set-face, bake-image)" >&2; exit 1
  fi
}

wait_ready() {
  echo -n "Chờ LiveTalking sẵn sàng"
  for _ in $(seq 1 90); do
    case "$(vm_ssh 'if [ -f /opt/avatar-server/READY ]; then echo READY; elif [ -f /opt/avatar-server/FAILED ]; then echo FAILED; fi' 2>/dev/null)" in
      READY) echo " -> sẵn sàng"; return 0 ;;
      FAILED) echo; echo "LiveTalking khởi động LỖI. Xem: bash avatar-server.sh logs"; return 1 ;;
    esac
    echo -n "."; sleep 10
  done
  echo; echo "Quá 15 phút chưa sẵn sàng. Xem: bash avatar-server.sh logs"; return 1
}

cmd_start() {
  local mode="${1:-dev}" provisioning
  ensure_local_secrets; ensure_address; cmd_allow_ip
  case "$(vm_status)" in
    RUNNING) echo "VM $VM đang chạy."; wait_ready; cmd_status; return ;;
    TERMINATED|STOPPED|SUSPENDED)
      # AVATAR-1: máy cố định, chỉ bật lại. Đẩy vm/* mới nhất vào metadata trước (startup.sh chạy lại mỗi lần khởi
      # động và lấy file từ metadata), đổi spot/standard theo mode nếu khác.
      local z want cur out
      z=$(vm_zone)
      if [ "$mode" = "demo" ]; then want=STANDARD; else want=SPOT; fi
      cur=$(gc compute instances describe "$VM" --zone="$z" --format="value(scheduling.provisioningModel)")
      if [ "$cur" != "$want" ]; then
        echo "Đổi máy từ $cur sang $want ..."
        gc compute instances set-scheduling "$VM" --zone="$z" --provisioning-model="$want" --instance-termination-action=STOP >/dev/null \
          || echo "  (không đổi được, bật với $cur)"
      fi
      gc compute instances add-metadata "$VM" --zone="$z" \
        --metadata=api-token="$(cat "$API_TOKEN_FILE")",avatar-id="$AVATAR_ID",renderer="$RENDERER",idle-minutes="$IDLE_MINUTES" \
        --metadata-from-file=startup-script="$HERE/vm/startup.sh",run-livetalking-py="$HERE/vm/run_livetalking.py",ditto-server-py="$HERE/vm/ditto_server.py",warmup-py="$HERE/vm/warmup.py",idle-watch-sh="$HERE/vm/idle_watch.sh" >/dev/null
      echo "Bật lại VM $VM ở $z ..."
      if ! out=$(gc compute instances start "$VM" --zone="$z" 2>&1); then
        echo "$out" | grep -vE "gcloud feedback|run-diagnostics|^[[:space:]]*$" | tail -4
        echo "Zone $z có thể đang hết GPU L4: thử lại sau vài phút (hoặc 'destroy' rồi 'start' để tạo ở zone khác)."
        return 1
      fi
      wait_ready; cmd_status; return ;;
  esac
  if [ "$mode" = "demo" ]; then provisioning=STANDARD; else provisioning=SPOT; fi
  echo "Tạo VM cố định $VM ($MACHINE, L4, $provisioning, tự dừng sau $MAX_RUN) từ $(image_args) ..."
  printf '%s:%s\n' "$SSH_USER" "$(cat "$SSH_KEY.pub")" > "$CONF_DIR/ssh-keys.txt"
  local zone created="" out
  for zone in $ZONES; do
  if out=$(gc compute instances create "$VM" --zone="$zone" --machine-type="$MACHINE" \
    --accelerator=type=nvidia-l4,count=1 --maintenance-policy=TERMINATE \
    --provisioning-model="$provisioning" \
    --max-run-duration="$MAX_RUN" --instance-termination-action=STOP \
    $(image_args) --boot-disk-size=150GB --boot-disk-type=pd-balanced \
    --address="$(static_ip)" --tags=livetalking --labels=purpose=livetalking \
    --no-service-account --no-scopes \
    --metadata=avatar-id="$AVATAR_ID",renderer="$RENDERER",idle-minutes="$IDLE_MINUTES",turn-password="$(cat "$TURN_PASS_FILE")",api-token="$(cat "$API_TOKEN_FILE")" \
    --metadata-from-file=startup-script="$HERE/vm/startup.sh",run-livetalking-py="$HERE/vm/run_livetalking.py",ditto-server-py="$HERE/vm/ditto_server.py",warmup-py="$HERE/vm/warmup.py",idle-watch-sh="$HERE/vm/idle_watch.sh",ssh-keys="$CONF_DIR_ARG/ssh-keys.txt" \
    2>&1); then created="$zone"; break; fi
    if echo "$out" | grep -qiE "stockout|ZONE_RESOURCE_POOL_EXHAUSTED|does not have enough resources|canceled"; then
      # "canceled": Google huỷ yêu cầu spot khi zone thiếu GPU (gặp 07/12/2026), cũng thử zone khác
      gc compute instances delete "$VM" --zone="$zone" --quiet >/dev/null 2>&1 || true
      echo "  $zone: hết GPU L4 (hoặc bị huỷ), thử zone khác..."; continue
    fi
    # gcloud có thể timeout khi chờ Google trả lời dù VM vẫn được tạo (gặp 08/12/2026): kiểm tra lại trước khi báo lỗi
    case "$(vm_status)" in PROVISIONING|STAGING|RUNNING) created="$zone"; echo "  gcloud lỗi khi chờ nhưng VM đã được tạo."; break ;; esac
    echo "$out" | grep -vE "gcloud feedback|run-diagnostics|report this issue|check gcloud for common|^[[:space:]]*$" | tail -8; return 1
  done
  [ -n "$created" ] || { echo "Tất cả zone ($ZONES) đều hết GPU L4. Thử lại sau vài phút, hoặc 'start demo' (standard ít hết hơn spot)."; return 1; }
  echo "  -> đã tạo ở zone $created"
  wait_ready
  cmd_status
}

cmd_stop() {
  case "$(vm_status)" in
    "") echo "Không có VM $VM." ;;
    TERMINATED|STOPPED|SUSPENDED) echo "VM $VM đã tắt." ;;
    *) gc compute instances stop "$VM" --zone="$(vm_zone)" >/dev/null
       echo "Đã dừng VM $VM (đĩa + IP tĩnh vẫn giữ, chỉ tốn tiền đĩa). Bật lại: start, hoặc nút Bật trên trang admin." ;;
  esac
}

cmd_destroy() {
  if [ -z "$(vm_status)" ]; then echo "Không có VM $VM."; return; fi
  gc compute instances delete "$VM" --zone="$(vm_zone)" --quiet >/dev/null
  echo "Đã xoá hẳn VM $VM (image và IP tĩnh vẫn giữ). Lần start sau tạo lại từ image."
}

cmd_status() {
  local st ip
  st=$(vm_status); ip=$(static_ip)
  echo "VM: ${st:-KHÔNG CÓ} | IP tĩnh: ${ip:-chưa tạo} | avatar: $AVATAR_ID"
  if [ "$st" = "RUNNING" ]; then
    echo -n "Phiên đang mở: "
    { curl -s --max-time 5 -H "X-Avatar-Token: $(cat "$API_TOKEN_FILE" 2>/dev/null)" "http://$ip:8010/api/admin/sessions" | grep -o '"sessionid"' || true; } | wc -l
    echo "Cho backend/.env: AVATAR_PROVIDER=livetalking  AVATAR_SERVER_URL=http://$ip:8010"
    echo "                  AVATAR_SERVER_TOKEN=<nội dung file $API_TOKEN_FILE>"
  fi
}

cmd_reload() {
  # Đẩy bản mới của vm/*.sh, vm/*.py lên VM đang chạy rồi chạy lại startup-script (không tạo lại VM)
  ensure_local_secrets
  gc compute instances add-metadata "$VM" --zone="$(vm_zone)" --metadata=api-token="$(cat "$API_TOKEN_FILE")",avatar-id="$AVATAR_ID",renderer="$RENDERER" \
    --metadata-from-file=startup-script="$HERE/vm/startup.sh",run-livetalking-py="$HERE/vm/run_livetalking.py",ditto-server-py="$HERE/vm/ditto_server.py",warmup-py="$HERE/vm/warmup.py",idle-watch-sh="$HERE/vm/idle_watch.sh" >/dev/null
  vm_ssh "sudo rm -f /opt/avatar-server/READY /opt/avatar-server/FAILED; sudo nohup google_metadata_script_runner startup >/dev/null 2>&1 &"
  wait_ready
}

cmd_logs() {
  vm_ssh "sudo tail -n 30 /var/log/avatar-startup.log; echo ---; sudo journalctl -u livetalking -n 40 --no-pager | grep -v 'it/s\]'; echo ---; sudo tail -n 5 /var/log/avatar-idle.log"
}

cmd_make_avatar() {
  local video="$1" id="$2" from="${3:-}" to="${4:-}" src=/tmp/avatar-src.mp4
  [ -f "$video" ] || { echo "Không thấy file $video"; exit 1; }
  echo "Gửi video lên VM và tạo avatar $id (MuseTalk) ..."
  scp $(ssh_opts) -q "$video" "$SSH_USER@$(static_ip):$src"
  scp $(ssh_opts) -q "$HERE/vm/bake_silent_frames.py" "$HERE/vm/still_loop.py" "$SSH_USER@$(static_ip):/tmp/"
  if [ -n "$from" ] && [ -n "$to" ]; then
    # Tuỳ chọn: chỉ lấy một đoạn của video (vd. bỏ đoạn đầu/cuối xấu). Miệng không cần ngậm vì bước
    # bake_silent_frames bên dưới vẽ lại miệng ở mọi khung.
    echo "Cắt đoạn ${from}s -> ${to}s, 25 FPS, bỏ âm thanh"
    vm_ssh "ffmpeg -v error -y -i $src -ss $from -to $to -an -r 25 -c:v libx264 -crf 16 -pix_fmt yuv420p /tmp/avatar-cut.mp4"
    src=/tmp/avatar-cut.mp4
  fi
  # Ba bước (đo và lý do: nhật ký mục "CALL-1 đồng bộ môi", 07/12/2026):
  # 1) genavatar trên video gốc (avatar tạm <id>_tmp)
  # 2) bake_silent_frames: MuseTalk vẽ miệng ngậm cho mọi khung, ảnh tham chiếu tính lại từ khung đã ngậm,
  #    chọn khung neo có dáng miệng điển hình nhất
  # 3) Mặc định (A2): LivePortrait dựng clip trạng thái từ MỘT khung neo (nhánh else bên dưới).
  #    AVATAR_STATES=still: bản cũ still_loop (một khung + "thở" nhẹ cả khung), không có clip trạng thái.
  #    Cả hai đều KHÔNG bake lại: lúc im môi đứng yên, không có đường ghép (bản dán miệng/cằm lên video Veo
  #    đang lắc đầu lộ hai đường viền hàm, đã bỏ). Khi nói MuseTalk vẽ miệng lên khung đang phát.
  vm_ssh "cd ~/LiveTalking && rm -rf data/avatars/${id}_tmp && ~/MuseTalk/venv/bin/python -m avatars.musetalk.genavatar --file $src --avatar_id ${id}_tmp 2>&1 | tail -1"
  echo "Vẽ miệng ngậm + chọn khung neo ..."
  local anchor
  anchor=$(vm_ssh "cd ~/LiveTalking && venv/bin/python /tmp/bake_silent_frames.py ${id}_tmp 2 auto 2>&1" | grep -oE 'khung neo [0-9]+' | tail -1 | grep -oE '[0-9]+')
  [ -n "$anchor" ] || { echo "bake_silent_frames lỗi"; exit 1; }
  # Khung neo tự chọn chỉ xét dáng miệng, có thể rơi vào lúc chớp mắt (khung 7 của interviewer_f nhắm mắt).
  # Xem khung mở mắt trong video nguồn rồi chỉ định: AVATAR_ANCHOR=24 bash avatar-server.sh make-avatar ...
  anchor="${AVATAR_ANCHOR:-$anchor}"
  if [ "${AVATAR_STATES:-liveportrait}" = "still" ]; then
    echo "Khung neo $anchor. Dựng vòng \"một khung + thở\" rồi tạo avatar $id (không có clip trạng thái) ..."
    vm_ssh "cd ~/LiveTalking && venv/bin/python /tmp/still_loop.py ${id}_tmp $anchor /tmp/avatar-frozen.mp4 && rm -rf data/avatars/$id && ~/MuseTalk/venv/bin/python -m avatars.musetalk.genavatar --file /tmp/avatar-frozen.mp4 --avatar_id $id 2>&1 | tail -1 && rm -rf data/avatars/${id}_tmp && ls data/avatars/$id/full_imgs | wc -l"
  else
    # 3) A2: LivePortrait dựng clip NGHE / GẬT / NGHĨ từ khung neo (chỉ đầu + mắt, môi giữ nguyên ảnh neo),
    #    chuyển động lấy từ chính video nguồn (template .pkl). Vòng im của avatar = clip nghe; gật/nghĩ cài
    #    thành clip trạng thái (states.json) để backend gọi POST /avatar_state. Lần đầu thêm ~6 phút cài LivePortrait.
    echo "Khung neo $anchor. Dựng clip trạng thái bằng LivePortrait rồi tạo avatar $id ..."
    scp $(ssh_opts) -q "$HERE/vm/setup_liveportrait.sh" "$HERE/vm/make_state_clips.py" "$HERE/vm/install_state_clips.py" "$SSH_USER@$(static_ip):/tmp/"
    vm_ssh "bash /tmp/setup_liveportrait.sh 2>&1 | tail -1 && cp /tmp/make_state_clips.py ~/LivePortrait/"
    local clips=/tmp/avatar-states
    vm_ssh "rm -rf $clips && mkdir -p $clips && cd ~/LiveTalking && venv/bin/python -c \"import os,shutil; d='data/avatars/${id}_tmp/full_imgs'; n=sorted(os.listdir(d),key=lambda x:int(os.path.splitext(x)[0])); shutil.copy(os.path.join(d,n[$anchor]),'$clips/anchor.png')\""
    # inference.py với video làm nguồn chuyển động tự ghi template drive.pkl cạnh video
    vm_ssh "cd ~/LivePortrait && cp $src $clips/drive.mp4 && venv/bin/python inference.py -s $clips/anchor.png -d $clips/drive.mp4 -o $clips/tpl --animation_region pose_eyes >/dev/null 2>&1 && venv/bin/python make_state_clips.py $clips/anchor.png $clips/drive.pkl $clips"
    vm_ssh "cd ~/LiveTalking && rm -rf data/avatars/$id && ~/MuseTalk/venv/bin/python -m avatars.musetalk.genavatar --file $clips/listen.mp4 --avatar_id $id 2>&1 | tail -1 && venv/bin/python /tmp/install_state_clips.py $id $clips && rm -rf data/avatars/${id}_tmp && ls data/avatars/$id/full_imgs | wc -l"
  fi
  echo "Xong. Thử ngay: AVATAR_ID=$id (sửa metadata) hoặc bake-image để lưu avatar vào image."
}

cmd_bake_image() {
  local name="livetalking-$(date +%Y%m%d-%H%M)" z; z=$(vm_zone)
  [ "$(vm_status)" = "RUNNING" ] || [ "$(vm_status)" = "TERMINATED" ] || { echo "Không có VM để chụp."; exit 1; }
  # Xoá cờ READY/FAILED để image không mang cờ cũ ("start" có thể đọc cờ cũ trước khi startup.sh kịp xoá)
  vm_ssh "sudo systemctl stop livetalking; sudo rm -f /opt/avatar-server/READY /opt/avatar-server/FAILED; sync" || true
  gc compute instances stop "$VM" --zone="$z" >/dev/null
  gc compute images create "$name" --family="$IMAGE_FAMILY" --source-disk="$VM" --source-disk-zone="$z" \
    --storage-location="$REGION" --labels=purpose=livetalking >/dev/null
  gc compute instances delete "$VM" --zone="$z" --quiet >/dev/null
  echo "Đã tạo image $name (họ $IMAGE_FAMILY), VM đã xoá. Lần start sau dùng image này."
}

cmd_build_image() {
  ensure_local_secrets; ensure_address; cmd_allow_ip
  printf '%s:%s\n' "$SSH_USER" "$(cat "$SSH_KEY.pub")" > "$CONF_DIR/ssh-keys.txt"
  gc compute instances create "$VM" --zone="$BUILD_ZONE" --machine-type="$MACHINE" \
    --accelerator=type=nvidia-l4,count=1 --maintenance-policy=TERMINATE \
    --provisioning-model=SPOT --instance-termination-action=DELETE --max-run-duration=4h \
    --image-family=common-cu129-ubuntu-2204-nvidia-580 --image-project=deeplearning-platform-release \
    --boot-disk-size=150GB --boot-disk-type=pd-balanced --address="$(static_ip)" --tags=livetalking \
    --metadata-from-file=ssh-keys="$CONF_DIR_ARG/ssh-keys.txt" >/dev/null
  for _ in $(seq 1 30); do vm_ssh true 2>/dev/null && break; sleep 10; done
  scp $(ssh_opts) -q "$HERE/vm/setup.sh" "$SSH_USER@$(static_ip):~/setup.sh"
  vm_ssh "bash ~/setup.sh > ~/setup.log 2>&1; tail -3 ~/setup.log"
  echo "Cài xong. Tạo avatar (make-avatar) rồi bake-image."
}
# AVATAR-1: service account riêng cho backend (nút Bật/Tắt trên trang admin), chỉ đủ quyền xem / bật / tắt VM: không
# tạo, không xoá, không sửa gì khác. Lộ khoá thì kẻ gian cũng chỉ bật/tắt được VM, không đụng Vertex/TTS/dữ liệu.
ADMIN_PERMISSIONS="compute.instances.get,compute.instances.list,compute.instances.start,compute.instances.stop,compute.zoneOperations.get"
cmd_make_admin_sa() {
  ensure_local_secrets
  local email="$ADMIN_SA@$PROJECT.iam.gserviceaccount.com"
  if ! gc iam service-accounts describe "$email" >/dev/null 2>&1; then
    echo "Tạo service account $email ..."
    gc iam service-accounts create "$ADMIN_SA" --display-name="avatar-vm-admin-backend" >/dev/null
  fi
  if gc iam roles describe "$ADMIN_ROLE" >/dev/null 2>&1; then
    gc iam roles update "$ADMIN_ROLE" --permissions="$ADMIN_PERMISSIONS" --quiet >/dev/null
  else
    gc iam roles create "$ADMIN_ROLE" --title="AvatarVmController" --stage=GA --permissions="$ADMIN_PERMISSIONS" >/dev/null
  fi
  gc projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$email"     --role="projects/$PROJECT/roles/$ADMIN_ROLE" --condition=None >/dev/null
  if [ ! -f "$ADMIN_SA_KEY" ]; then
    gc iam service-accounts keys create "$ADMIN_SA_KEY" --iam-account="$email" >/dev/null
    chmod 600 "$ADMIN_SA_KEY" 2>/dev/null || true
  fi
  echo "Xong. Khoá: $ADMIN_SA_KEY (KHÔNG commit). Cho backend/.env:"
  echo "  AVATAR_VM_CONTROL=enabled  AVATAR_GCP_PROJECT=$PROJECT  AVATAR_GCP_KEY_FILE=<đường dẫn file khoá trên máy chạy backend>"
}

case "${1:-}" in
  start) cmd_start "${2:-dev}" ;;
  stop) cmd_stop ;;
  destroy) cmd_destroy ;;
  status) cmd_status ;;
  allow-ip) cmd_allow_ip ;;
  logs) cmd_logs ;;
  reload) cmd_reload ;;
  ssh) shift; vm_ssh "$@" ;;
  keep)
    m="${2:?thiếu số phút}"; [[ "$m" =~ ^[0-9]+$ ]] && [ "$m" -le 240 ] || { echo "số phút 0..240"; exit 1; }
    vm_ssh "echo $(( $(date +%s) + $m * 60 )) | sudo tee /opt/avatar-server/KEEP_UNTIL >/dev/null" && echo "Giữ máy thêm $m phút." ;;
  set-face)
    f="${2:?thiếu ảnh}"; id="${3:?thiếu avatar_id}"; [ -f "$f" ] || { echo "Không thấy $f"; exit 1; }
    scp $(ssh_opts) -q "$f" "$SSH_USER@$(static_ip):/tmp/face-src.png"
    # Ditto nhận ảnh bất kỳ cỡ; cắt về 1280x720 cho khớp khung WebRTC (ảnh Gemini 16:9 là 1344x768)
    vm_ssh "mkdir -p ~/ditto/avatars && ffmpeg -v error -y -i /tmp/face-src.png -vf 'scale=1280:-2,crop=1280:720:0:(ih-720)/2' ~/ditto/avatars/$id.png && ls -la ~/ditto/avatars/$id.png" ;;
  make-avatar) cmd_make_avatar "${2:?thiếu video}" "${3:?thiếu avatar_id}" "${4:-}" "${5:-}" ;;
  bake-image) cmd_bake_image ;;
  build-image) cmd_build_image ;;
  make-admin-sa) cmd_make_admin_sa ;;
  *) sed -n '2,23p' "$0"; exit 1 ;;
esac
