#!/bin/bash
# Tác dụng: tự tắt VM GPU khi avatar không nói câu nào trong IDLE_MINUTES phút (mặc định 30).
#   Chạy nền do startup.sh khởi động. Mỗi 60s đọc GET /api/admin/sessions (chỉ gọi từ localhost).
#   "Đang dùng" = có ít nhất một phiên đang nói (speaking=true). Không dựa vào số phiên vì
#   LiveTalking GIỮ phiên sau khi trình duyệt đóng (đo 07/12/2026: phiên của lần thử đã đóng vẫn
#   nằm trong danh sách, máy không bao giờ tắt). Trong buổi phỏng vấn thật, avatar hỏi vài phút một
#   lần nên ngưỡng 30 phút không cắt ngang người đang trả lời.
#   Giữ máy có hạn khi đang làm việc không có tiếng nói (dựng avatar/clip): file KEEP_UNTIL chứa mốc epoch;
#   còn hạn thì coi như đang dùng ("avatar-server.sh keep <phút>"). Hết hạn thì tự tắt như thường.
#   Tắt bằng "shutdown -h now": VM chuyển sang STOPPED, chỉ còn tính tiền đĩa; lệnh "start" của
#   avatar-server.sh hoặc nút Bật trên trang admin (AVATAR-1) bật lại đúng máy này.
#   Server không trả lời (chưa lên / crash): coi như đang dùng tối đa DOWN_MINUTES phút LIÊN TỤC (mặc định 15,
#   đủ cho lúc khởi động), quá thì tắt máy. Trước 08/12/2026 không có giới hạn này: Ditto crash lặp (driver
#   NVIDIA không nạp sau khi Ubuntu tự nâng kernel) giữ VM chạy ~5 giờ mà không tự tắt.
#   IDLE_POLL_SECONDS / SESSIONS_URL / SHUTDOWN_CMD / KEEP_FILE chỉ để thử (mặc định 60 / localhost:8010 /
#   shutdown -h now / /opt/avatar-server/KEEP_UNTIL).
IDLE_MINUTES="${IDLE_MINUTES:-30}"
DOWN_MINUTES="${DOWN_MINUTES:-15}"
POLL="${IDLE_POLL_SECONDS:-60}"
SESSIONS_URL="${SESSIONS_URL:-http://127.0.0.1:8010/api/admin/sessions}"
SHUTDOWN_CMD="${SHUTDOWN_CMD:-shutdown -h now}"
KEEP_FILE="${KEEP_FILE:-/opt/avatar-server/KEEP_UNTIL}"
last_active=$(date +%s)
down_since=""
while true; do
  sleep "$POLL"
  # In "<số phiên> <số phiên đang nói>", hoặc "-1 -1" khi server chưa lên / lỗi
  read -r count speaking < <(curl -s --max-time 5 "$SESSIONS_URL" \
    | python3 -c 'import sys,json
try:
    s=(json.load(sys.stdin).get("data") or {}).get("sessions") or []
    print(len(s), sum(1 for x in s if x.get("speaking")))
except Exception:
    print(-1, -1)')
  now=$(date +%s)
  down_min=0
  if [ "$count" = "-1" ]; then
    # Server không trả lời: không tính là rảnh (có thể đang khởi động), nhưng chỉ trong DOWN_MINUTES phút liên tục
    [ -n "$down_since" ] || down_since=$now
    down_min=$(( (now - down_since) / 60 ))
    last_active=$now
  else
    down_since=""
    if [ "$speaking" != "0" ]; then last_active=$now; fi
  fi
  # "keep": đang dựng avatar/clip, server có thể bị dừng có chủ đích -> không tắt vì rảnh lẫn vì server không trả lời
  keep_until=$(cat "$KEEP_FILE" 2>/dev/null || echo 0)
  if [[ "$keep_until" =~ ^[0-9]+$ ]] && [ "$keep_until" -gt "$now" ]; then
    last_active=$now; down_since=""; down_min=0
  fi
  idle=$(( (now - last_active) / 60 ))
  echo "$(date -u +%FT%TZ) sessions=$count speaking=$speaking idle_min=$idle limit=$IDLE_MINUTES down_min=$down_min down_limit=$DOWN_MINUTES"
  if [ -n "$down_since" ] && [ "$down_min" -ge "$DOWN_MINUTES" ]; then
    echo "Server avatar không trả lời trong $DOWN_MINUTES phút liên tục (crash / không khởi động được) -> tắt máy"
    $SHUTDOWN_CMD
  elif [ "$idle" -ge "$IDLE_MINUTES" ]; then
    echo "Avatar không nói câu nào trong $IDLE_MINUTES phút -> tắt máy"
    $SHUTDOWN_CMD
  fi
done
