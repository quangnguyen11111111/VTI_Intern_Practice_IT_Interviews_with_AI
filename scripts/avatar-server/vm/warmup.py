# Tác dụng: "làm nóng" LiveTalking ngay sau khi khởi động: mở một phiên WebRTC tới localhost rồi đóng hẳn (/close_session).
#   Lý do (C0, 07/12/2026): phiên đầu tiên sau khi server lên phải nạp avatar/model, làm vòng sự kiện bị
#   chặn và kiểm tra ICE quá hạn -> phiên đầu của người dùng thật bị lỗi. Phiên làm nóng gánh việc đó.
#   Cách dùng (trên VM): venv/bin/python warmup.py [http://127.0.0.1:8010]
import asyncio
import json
import sys
import urllib.request

from aiortc import RTCPeerConnection

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8010"


def _post_json(path, body):
    req = urllib.request.Request(
        BASE + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.loads(res.read())


async def main():
    pc = RTCPeerConnection()
    pc.addTransceiver("video", direction="recvonly")
    pc.addTransceiver("audio", direction="recvonly")
    await pc.setLocalDescription(await pc.createOffer())
    answer = await asyncio.get_running_loop().run_in_executor(
        None, _post_json, "/offer", {"sdp": pc.localDescription.sdp, "type": "offer"}
    )
    print("warmup session", answer.get("sessionid"))
    await asyncio.sleep(15)  # đủ để server nạp xong avatar cho phiên
    await pc.close()
    # Phiên làm nóng không bao giờ bắt tay xong (không setRemoteDescription) nên LiveTalking không tự xoá:
    # trước C3 nó thành phiên "ma" tồn tại mãi. Đóng hẳn bằng /close_session (localhost không cần token).
    closed = await asyncio.get_running_loop().run_in_executor(
        None, _post_json, "/close_session", {"sessionid": answer.get("sessionid")}
    )
    print("warmup done", closed.get("data"))


asyncio.run(main())
