# Tác dụng: chạy LiveTalking (app.py) trên VM GPU kèm các bản vá (không sửa file thư viện): vai DTLS cho
#   aiortc; token X-Avatar-Token; POST /close_session; tự đóng phiên quá tuổi (C3).
#   Bản vá: aiortc mặc định trả lời offer "actpass" bằng vai DTLS client ("a=setup:active"); Chrome/Edge
#   không trả lời ClientHello của aiortc (đo ở bước C0, 07/12/2026) nên kết nối treo ở DTLS.
#   Ở đây ép aiortc nhận vai DTLS server ("a=setup:passive"), trình duyệt làm client -> bắt tay được.
#   Cách dùng (trên VM): venv/bin/python run_livetalking.py <các tham số của app.py>
import logging
import os
import runpy
import sys

from aiortc import RTCPeerConnection

_original_create_answer = RTCPeerConnection.createAnswer


async def _create_answer_as_dtls_server(self):
    """Trước khi aiortc dựng answer, gán vai DTLS = server cho mọi transport còn "auto"."""
    for transceiver in self.getTransceivers():
        transport = transceiver.receiver.transport
        if transport is not None and transport._role == "auto":
            transport._set_role("server")
    sctp = getattr(self, "_RTCPeerConnection__sctp", None)
    if sctp is not None and sctp.transport._role == "auto":
        sctp.transport._set_role("server")
    return await _original_create_answer(self)


RTCPeerConnection.createAnswer = _create_answer_as_dtls_server

if os.environ.get("LT_DEBUG_WEBRTC") == "1":
    logging.basicConfig(level=logging.INFO)
    for name in ("aioice", "aiortc.rtcdtlstransport", "aiortc.rtcicetransport"):
        logging.getLogger(name).setLevel(logging.DEBUG)

# Chạy app.py của LiveTalking như khi gọi "python app.py ..." (thư mục làm việc phải là ~/LiveTalking).
# runpy không tự thêm thư mục làm việc vào sys.path (sys.path[0] là thư mục của file này),
# nên phải thêm, nếu không sẽ lỗi "No module named 'server'" (gặp 07/12/2026).
sys.path.insert(0, os.getcwd())

# ---------------------------------------------------------------------------------------------
# C3 (07/12/2026): bổ sung cho backend dự án gọi an toàn. LiveTalking 60647d8 không có 3 thứ dưới:
#  1) Token: mọi request phải có header X-Avatar-Token = $LT_API_TOKEN (trừ request từ chính máy:
#     warmup.py, idle_watch.sh). Trình duyệt không gọi thẳng cổng 8010; backend chuyển SDP hộ.
#  2) POST /close_session {sessionid}: đóng kết nối WebRTC -> LiveTalking tự xoá phiên. Không có route
#     này thì phiên chỉ mất khi kết nối "failed/closed"; trình duyệt đóng đột ngột để lại phiên "ma"
#     (gặp ở C2) và LiveTalking từ chối mọi cuộc gọi mới khi đủ --max_session phiên.
#  3) Phiên quá LT_SESSION_MAX_MINUTES phút (mặc định 90) bị đóng: chốt chặn cuối cho phiên ma.
import asyncio  # noqa: E402
import time  # noqa: E402

from aiohttp import web  # noqa: E402

import server.routes as lt_routes  # noqa: E402
from server.rtc_manager import RTCManager  # noqa: E402
from server.session_manager import session_manager  # noqa: E402

_API_TOKEN = os.environ.get("LT_API_TOKEN", "")
_MAX_AGE_S = int(os.environ.get("LT_SESSION_MAX_MINUTES", "90")) * 60
_LOCAL = {"127.0.0.1", "::1"}
_log = logging.getLogger("avatar-patch")


@web.middleware
async def _token_guard(request, handler):
    if not _API_TOKEN or request.method == "OPTIONS" or request.remote in _LOCAL:
        return await handler(request)
    if request.headers.get("X-Avatar-Token", "") != _API_TOKEN:
        return web.json_response({"code": -1, "msg": "unauthorized"}, status=401)
    return await handler(request)


async def _close_pc_of(sessionid):
    avatar_session = session_manager.get_session(sessionid)
    pc = getattr(avatar_session, "_avatar_pc", None) if avatar_session is not None else None
    if pc is not None:
        await pc.close()  # handler connectionstatechange của LiveTalking sẽ remove_session
    session_manager.remove_session(sessionid)  # phòng khi pc đã đóng từ trước


async def _close_session(request):
    params = await request.json()
    sessionid = str(params.get("sessionid", ""))
    if not session_manager.has_session(sessionid):
        return lt_routes.json_ok(data={"closed": False})
    await _close_pc_of(sessionid)
    return lt_routes.json_ok(data={"closed": True})


async def _reap_old_sessions():
    while True:
        await asyncio.sleep(60)
        now = time.time()
        for sid, avatar_session in list(session_manager.sessions.items()):
            born = getattr(avatar_session, "_avatar_born", None)
            if born is not None and now - born > _MAX_AGE_S:
                _log.warning("closing session %s: older than %ss", sid, _MAX_AGE_S)
                try:
                    await _close_pc_of(sid)
                except Exception:  # noqa: BLE001
                    _log.exception("reap failed")


_original_setup_routes = lt_routes.setup_routes


def _setup_routes(app):
    app.middlewares.append(_token_guard)
    app.router.add_post("/close_session", _close_session)

    async def _start_reaper(_app):
        _app["avatar_reaper"] = asyncio.get_event_loop().create_task(_reap_old_sessions())

    app.on_startup.append(_start_reaper)
    return _original_setup_routes(app)


lt_routes.setup_routes = _setup_routes  # app.py "from server.routes import setup_routes" lấy bản này

_original_create_pc = RTCManager._create_pc_and_answer


async def _create_pc_and_remember(self, avatar_session, sessionid, offer):
    pc = await _original_create_pc(self, avatar_session, sessionid, offer)
    avatar_session._avatar_pc = pc
    avatar_session._avatar_born = time.time()
    return pc


RTCManager._create_pc_and_answer = _create_pc_and_remember

# ---------------------------------------------------------------------------------------------
# A2 (07/12/2026): trạng thái NGHE / NGHĨ / GẬT ĐẦU của người phỏng vấn (kế hoạch mục 9).
#  - Clip trạng thái dựng trước bằng LivePortrait (make_state_clips.py) nằm ở data/avatars/<id>/states/,
#    mô tả trong states.json (định dạng "custom_config" của LiveTalking: audiotype, imgpath, audiopath).
#    Vòng im mặc định của avatar (full_imgs) CHÍNH LÀ clip NGHE, nên LISTENING = bỏ clip trạng thái.
#  - Mở phiên không kèm custom_config thì tự nạp states.json của avatar (backend không cần biết đường dẫn).
#  - POST /avatar_state {sessionid, state}: LISTENING | THINKING | NOD. Đang nói thì bỏ qua THINKING/NOD
#    (LiveTalking phát clip trạng thái TRƯỚC giọng nói đang chờ, sẽ cắt lời). Trả {applied}.
#  - Có giọng mới (/humanaudio) thì bỏ clip trạng thái ngay, nếu không avatar nói trễ tới khi clip hết.
#  - Chuyển mờ: hai khung liền nhau chênh lớn (đổi clip, nói ↔ im) thì hoà dần LT_XFADE_FRAMES khung.
#    Bản có sẵn của LiveTalking chỉ áp dụng nói ↔ im và đang tắt bằng biến cục bộ (enable_transition).
import cv2  # noqa: E402
import numpy as np  # noqa: E402

from avatars.base_avatar import BaseAvatar  # noqa: E402

STATE_AUDIOTYPE = {"THINKING": 2, "NOD": 3}
_XFADE_FRAMES = int(os.environ.get("LT_XFADE_FRAMES", "6"))
# Ngưỡng đo trên interviewer_f_lp2 (ảnh xám 64x36, chênh tuyệt đối trung bình): hai khung liền nhau trong
# cùng clip TB 0,18, max 0,56; khung cuối clip này -> khung đầu clip kia TB 1,25 (p10 0,62). Chọn 0,8.
_XFADE_THRESHOLD = float(os.environ.get("LT_XFADE_THRESHOLD", "0.8"))


def _default_avatar_id():
    argv = sys.argv[1:]
    for i, a in enumerate(argv):
        if a == "--avatar_id" and i + 1 < len(argv):
            return argv[i + 1]
        if a.startswith("--avatar_id="):
            return a.split("=", 1)[1]
    return ""


_original_create_session = session_manager.create_session


async def _create_session_with_states(params, sessionid=None):
    if not params.get("custom_config"):
        avatar_id = params.get("avatar") or _default_avatar_id()
        path = f"./data/avatars/{avatar_id}/states/states.json"
        if avatar_id and os.path.isfile(path):
            with open(path, encoding="utf-8") as f:
                params = {**params, "custom_config": f.read()}
    return await _original_create_session(params, sessionid)


session_manager.create_session = _create_session_with_states


async def _avatar_state(request):
    params = await request.json()
    sessionid = str(params.get("sessionid", ""))
    state = str(params.get("state", ""))
    s = session_manager.get_session(sessionid)
    if s is None:
        return lt_routes.json_error("session not found")
    if state == "LISTENING":
        if s.custom_audiotype > 1:
            s.custom_audiotype = 0
        return lt_routes.json_ok(data={"applied": True})
    audiotype = STATE_AUDIOTYPE.get(state)
    if audiotype is None:
        return lt_routes.json_error("unknown state")
    pending = getattr(getattr(s, "asr", None), "queue", None)
    if s.is_speaking() or (pending is not None and pending.qsize() > 0):
        return lt_routes.json_ok(data={"applied": False, "reason": "speaking"})
    if s.custom_audio_index.get(audiotype) is None:
        return lt_routes.json_ok(data={"applied": False, "reason": "no clip"})
    s.set_custom_state(audiotype)
    return lt_routes.json_ok(data={"applied": True})


_original_put_audio_file = BaseAvatar.put_audio_file


def _put_audio_file_now(self, filebyte, datainfo={}):  # noqa: B006 (giữ chữ ký gốc)
    if self.custom_audiotype > 1:
        self.custom_audiotype = 0
    return _original_put_audio_file(self, filebyte, datainfo)


BaseAvatar.put_audio_file = _put_audio_file_now


def _install_crossfade(avatar_session):
    output = getattr(avatar_session, "output", None)
    if output is None or getattr(output, "_xfade_installed", False):
        return
    push = output.push_video_frame
    st = {"small": None, "last": None, "from": None, "k": 0}

    def push_with_xfade(frame):
        small = cv2.cvtColor(cv2.resize(frame, (64, 36), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
        if st["small"] is not None and st["last"] is not None and float(np.abs(small - st["small"]).mean()) > _XFADE_THRESHOLD:
            st["from"], st["k"] = st["last"], 0
        st["small"] = small
        out = frame
        if st["from"] is not None and st["k"] < _XFADE_FRAMES:
            st["k"] += 1
            a = st["k"] / (_XFADE_FRAMES + 1)
            out = cv2.addWeighted(st["from"], 1 - a, frame, a, 0)
        else:
            st["from"] = None
        st["last"] = out
        return push(out)

    output.push_video_frame = push_with_xfade
    output._xfade_installed = True


_create_pc_c3 = RTCManager._create_pc_and_answer


async def _create_pc_with_xfade(self, avatar_session, sessionid, offer):
    pc = await _create_pc_c3(self, avatar_session, sessionid, offer)
    if _XFADE_FRAMES > 0:
        _install_crossfade(avatar_session)
    return pc


RTCManager._create_pc_and_answer = _create_pc_with_xfade
_setup_routes_c3 = lt_routes.setup_routes


def _setup_routes_a2(app):
    app.router.add_post("/avatar_state", _avatar_state)
    return _setup_routes_c3(app)


lt_routes.setup_routes = _setup_routes_a2

if not _API_TOKEN:
    _log.warning("LT_API_TOKEN trống: KHÔNG kiểm token (chỉ dùng khi thử trên máy riêng)")

sys.argv = ["app.py"] + sys.argv[1:]
runpy.run_path("app.py", run_name="__main__")
