# Tác dụng: server người phỏng vấn ảo dùng Ditto (CALL-1, 07/12/2026), thay LiveTalking + MuseTalk.
#   Ditto sinh MỘT LẦN cả môi + biểu cảm + đầu + mắt từ âm thanh (không còn "lớp miệng" dán lên video).
#   API giống LiveTalking để backend (LiveTalkingAvatarRenderer) và warmup.py / idle_watch.sh dùng nguyên:
#     POST /offer {sdp,type} -> {sdp,type,sessionid}      POST /humanaudio (form: sessionid, file WAV)
#     POST /interrupt_talk, /is_speaking, /close_session {sessionid}     GET /api/admin/sessions
#     POST /nod {sessionid} -> data {nodded} (C5b, 08/12/2026: gật đầu khi ứng viên ngừng một ý; đang nói hoặc vừa
#       gật xong thì bỏ qua, trả nodded=false). Gật = cộng độ lệch pitch vào khâu motion_stitch của Ditto
#       (kwarg delta_pitch, cùng cơ chế ctrl_info của Ditto), không đổi khẩu hình hay biểu cảm.
#   Lỗi trả {code:-1, msg}; header X-Avatar-Token = $LT_API_TOKEN (trừ request từ chính máy).
#   Luồng: luồng âm thanh LIÊN TỤC (giọng nói nếu có, không thì im lặng) -> Ditto online (khối 5 khung = 200 ms)
#     -> mỗi khung hình ra ghép đúng 40 ms âm thanh đã sinh ra nó -> bộ phát 25 khung/giây -> WebRTC (2 track).
#     Lúc im Ditto vẫn sinh chuyển động (ngậm miệng, chớp mắt, đầu nhẹ) = trạng thái NGHE.
#   L4 sát ngưỡng 25 khung/giây (đo 24,0–25,3): khi hàng đợi ra sắp cạn thì bỏ qua warp+decode của một khung
#     (lặp khung trước, âm thanh vẫn đủ) để không trễ dồn.
#   Cách dùng (trên VM, ~/ditto): venv/bin/python ditto_server.py --source <ảnh.png> [--port 8010] [--emo 4]
import argparse
import asyncio
import collections
import fractions
import io
import math
import logging
import os
import queue
import sys
import threading
import time
import uuid

import librosa
import numpy as np
import soundfile as sf
from aiohttp import web
from aiortc import MediaStreamTrack, RTCConfiguration, RTCIceServer, RTCPeerConnection, RTCSessionDescription
from av import AudioFrame, VideoFrame

SR = 16000
FPS = 25
SPF = SR // FPS  # 640 mẫu âm thanh mỗi khung
CHUNK = (3, 5, 2)  # khối online của Ditto: 3 khung ngữ cảnh trước, 5 khung mới, 2 khung nhìn trước
STEP = CHUNK[1] * SPF
SPLIT = int(sum(CHUNK) * 0.04 * SR) + 80
LEAD_S = float(os.environ.get("DITTO_LEAD_S", "0.4"))  # nạp trước đồng hồ thật bao nhiêu giây (bù lúc khởi động)
PREBUF = int(os.environ.get("DITTO_PREBUF_FRAMES", "8"))  # khung đệm trước khi bắt đầu phát
INFLIGHT_MAX = int(os.environ.get("DITTO_INFLIGHT_MAX", "34"))  # tối đa số khung đã nạp mà Ditto chưa ra hình
SKIP_BACKLOG = int(os.environ.get("DITTO_SKIP_BACKLOG", "26"))  # Ditto đang giữ > số này khung -> được bỏ 1 khung
SKIP_GAP = int(os.environ.get("DITTO_SKIP_GAP", "8"))  # tối thiểu 8 khung giữa hai lần bỏ
WARM_DISCARD = 15  # bỏ các khung đầu luồng (miệng còn hé khi mô hình vừa khởi động, đo 07/12/2026)
NOD_DEG = float(os.environ.get("DITTO_NOD_DEG", "6"))  # biên độ gật (độ); dấu theo quy ước pitch của Ditto
NOD_FRAMES = int(os.environ.get("DITTO_NOD_FRAMES", "18"))  # độ dài một lần gật (18 khung = 0,72 s)
NOD_GAP_S = float(os.environ.get("DITTO_NOD_GAP_S", "3"))  # tối thiểu giữa hai lần gật
API_TOKEN = os.environ.get("LT_API_TOKEN", "")
MAX_AGE_S = int(os.environ.get("LT_SESSION_MAX_MINUTES", "90")) * 60
LOCAL = {"127.0.0.1", "::1"}
SKIP = object()
log = logging.getLogger("ditto-server")


# ---------------------------------------------------------------------------------------------
# Vai DTLS: giống run_livetalking.py, aiortc mặc định nhận vai client và Chrome/Edge không trả lời
# ClientHello của aiortc (đo ở C0) -> ép aiortc làm DTLS server ("a=setup:passive").
_original_create_answer = RTCPeerConnection.createAnswer


async def _create_answer_as_dtls_server(self):
    for transceiver in self.getTransceivers():
        transport = transceiver.receiver.transport
        if transport is not None and transport._role == "auto":
            transport._set_role("server")
    return await _original_create_answer(self)


RTCPeerConnection.createAnswer = _create_answer_as_dtls_server


class _Proxy:
    """Bọc một khâu của Ditto (đối tượng gọi được), giữ nguyên các thuộc tính khác."""

    def __init__(self, obj, fn):
        self._o, self._fn = obj, fn

    def __call__(self, *a, **k):
        return self._fn(self._o, *a, **k)

    def __getattr__(self, name):
        return getattr(self._o, name)

    def __setattr__(self, name, value):
        # Ditto gán thuộc tính lên khâu (vd. motion_stitch.d0 ở khối đầu): phải gán vào đối tượng thật
        if name in ("_o", "_fn") or self.__dict__.get("_o") is None:  # writer bọc None: gán lên chính proxy
            object.__setattr__(self, name, value)
        else:
            setattr(self._o, name, value)


def nod_curve(deg, frames):
    """Một lần gật: 0 -> deg -> 0 theo nửa chu kỳ cos (mượt ở hai đầu).
    Trả float của Python: np.float64 cộng vào pitch float32 của Ditto làm cả mảng thành float64 và TensorRT
    dựng ra khung đen (thử 08/12/2026)."""
    return [float(deg) * (1 - math.cos(2 * math.pi * (i + 1) / (frames + 1))) / 2 for i in range(frames)]


class DittoStream:
    """Một luồng Ditto chạy liên tục. Thread nạp âm thanh -> các worker của Ditto -> out_q (khung + 40 ms âm thanh)."""

    def __init__(self, sdk, source, emo):
        self.sdk = sdk
        self.lock = threading.Lock()
        self.speech = np.zeros(0, dtype=np.float32)  # giọng nói chờ nạp
        self.pending = collections.deque()  # (âm thanh 640 mẫu, là giọng nói?) theo thứ tự khung đã nạp
        self.out_q = queue.Queue()
        self.fed = 0
        self.played = 0
        self.speech_inflight = 0  # khung giọng nói đã nạp nhưng chưa phát
        self.mute_before = -1  # interrupt: tắt tiếng các khung giọng nói đã nạp có chỉ số < số này
        self.emitted = 0
        self.skipped = 0
        self.last_skip = -SKIP_GAP
        self.last_img = None
        self.running = True
        self.nod_q = collections.deque()  # độ lệch pitch cho các khung sắp qua motion_stitch (C5b)
        self.last_nod = 0.0
        self.nods = 0
        self.stitched = 0  # số khung đã qua motion_stitch (để biết gật hiện ra sau bao nhiêu khung)
        self.speech_t0 = None  # lúc nhận giọng nói khi đang im (đo trễ bắt đầu nói)

        sdk.setup(source, "/tmp/ditto-null.mp4", online_mode=True, emo=emo, N_d=-1)
        sdk.writer = _Proxy(None, lambda _o, img, fmt="rgb": self._on_frame(img))
        sdk.writer.close = lambda: None
        if not hasattr(sdk, "_orig_stages"):  # giữ khâu gốc: phiên sau bọc lại từ gốc, không bọc chồng phiên trước
            sdk._orig_stages = (sdk.warp_f3d, sdk.decode_f3d, sdk.putback, sdk.motion_stitch)
        warp, decode, putback, stitch = sdk._orig_stages
        sdk.motion_stitch = _Proxy(stitch, self._stitch)
        sdk.warp_f3d = _Proxy(warp, self._warp)
        sdk.decode_f3d = _Proxy(decode, lambda o, f: SKIP if f is SKIP else o(f))
        sdk.putback = _Proxy(putback, self._putback)
        self.buf = np.zeros(CHUNK[0] * SPF, dtype=np.float32)  # luồng đã nạp, bắt đầu bằng 3 khung im (như inference.py)
        self.buf_off = 0  # vị trí tuyệt đối của buf[0]
        self.next_i = 0  # vị trí tuyệt đối của cửa sổ kế tiếp
        self.feeder = threading.Thread(target=self._feed_loop, daemon=True)
        self.feeder.start()

    # -- các khâu bọc --
    def _stitch(self, o, x_s_info, x_d_info, **kw):
        # Gật đầu: cộng độ lệch pitch của khung kế tiếp trong hàng gật (Ditto đổi pitch sang độ rồi cộng)
        with self.lock:
            self.stitched += 1
            offset = self.nod_q.popleft() if self.nod_q else 0.0
        if offset:
            # Cộng thêm vào pitch gốc của cấu hình (overall_ctrl_info có sẵn delta_pitch=2), không đè
            base = kw.get("delta_pitch", (getattr(o, "overall_ctrl_info", None) or {}).get("delta_pitch", 0))
            kw["delta_pitch"] = base + offset
        return o(x_s_info, x_d_info, **kw)

    def _warp(self, o, f_s, x_s, x_d):
        idx = self.emitted  # gần đúng, chỉ để giãn cách các lần bỏ
        # Chỉ bỏ khi Ditto thật sự tụt (đang giữ nhiều khung chưa ra). Bản đầu xét out_q < 4 -> bỏ ~10% khung
        # vì bộ phát luôn lấy khung ngay khi có (đo 07/12/2026).
        if self.played > 0 and self.fed - self.emitted > SKIP_BACKLOG and idx - self.last_skip >= SKIP_GAP:
            self.last_skip = idx
            self.skipped += 1
            return SKIP
        return o(f_s, x_s, x_d)

    def _putback(self, o, frame_rgb, render_img, M_c2o):
        if render_img is SKIP and self.last_img is not None:
            return self.last_img
        if render_img is SKIP:
            return frame_rgb
        img = o(frame_rgb, render_img, M_c2o)
        self.last_img = img
        return img

    def _on_frame(self, img):
        with self.lock:
            audio, is_speech = self.pending.popleft() if self.pending else (np.zeros(SPF, np.float32), False)
        self.emitted += 1
        if self.emitted <= WARM_DISCARD:
            with self.lock:
                if is_speech:
                    self.speech_inflight = max(self.speech_inflight - 1, 0)
            return
        self.out_q.put((img, audio, is_speech, self.emitted))

    # -- nạp âm thanh --
    def add_speech(self, audio):
        with self.lock:
            if self.speech_t0 is None and len(self.speech) == 0 and self.speech_inflight == 0:
                self.speech_t0 = time.perf_counter()
            self.speech = np.concatenate([self.speech, audio.astype(np.float32)])

    def interrupt(self):
        with self.lock:
            self.speech_t0 = None
            self.speech = np.zeros(0, dtype=np.float32)
            self.mute_before = self.fed + 1  # mọi khung đã nạp (chỉ số < fed) bị tắt tiếng
            self.speech_inflight = 0  # đã tắt tiếng -> báo "hết nói" ngay (trước: chờ phát hết ~1,8 s)

    def speaking(self):
        with self.lock:
            return len(self.speech) > 0 or self.speech_inflight > 0

    def nod(self):
        """Gật một lần. Bỏ qua (False) khi đang nói, đang gật hoặc vừa gật chưa đủ NOD_GAP_S."""
        now = time.time()
        with self.lock:
            busy = len(self.speech) > 0 or self.speech_inflight > 0 or self.nod_q or now - self.last_nod < NOD_GAP_S
            if busy:
                return False
            self.nod_q.extend(nod_curve(NOD_DEG, NOD_FRAMES))
            self.last_nod = now
            self.nods += 1
            # Khung đã qua motion_stitch mà chưa phát: gật hiện ra sau chừng ấy khung (40 ms/khung)
            lag = self.stitched - self.played - min(self.emitted, WARM_DISCARD)
        log.info("nod #%d lag_frames=%d", self.nods, lag)
        return True

    def _feed_loop(self):
        # Nạp theo đồng hồ thật: khối thứ k (5 khung = 200 ms) nạp lúc t0 + k*0,2 - LEAD_S. Ditto cần nhiều khối
        # đầu vào mới ra khung đầu (~0,8 s), nên KHÔNG chờ theo số khung đã phát (thử 07/12/2026: kẹt ở khung 30).
        t0 = time.perf_counter()
        k = 0
        try:
            while self.running and not self.sdk.stop_event.is_set():
                wait = t0 + k * STEP / SR - LEAD_S - time.perf_counter()
                if wait > 0 or self.fed - self.emitted >= INFLIGHT_MAX:
                    time.sleep(min(max(wait, 0.005), 0.02))
                    continue
                if wait < -0.2:  # tụt sau đồng hồ (vd. khối đầu chạy chậm): KHÔNG nạp dồn để đuổi, dời mốc
                    t0 -= wait   # (thử 07/12/2026: nạp dồn -> Ditto giữ ~535 khung, giọng trễ ~20 giây)
                k += 1
                with self.lock:
                    take = self.speech[:STEP]
                    self.speech = self.speech[STEP:]
                    a = np.zeros(STEP, dtype=np.float32)
                    a[: len(take)] = take
                    # j, KHÔNG dùng lại k (bộ đếm khối): trước 08/12/2026 vòng này ghi đè k nên mốc đồng hồ không còn
                    # tác dụng, Ditto luôn giữ ~INFLIGHT_MAX khung -> giọng nói bắt đầu trễ ~1,8 s, bỏ khung liên tục
                    for j in range(CHUNK[1]):
                        sp = len(take) > j * SPF
                        self.pending.append((a[j * SPF:(j + 1) * SPF], sp))
                        if sp:
                            self.speech_inflight += 1
                    self.fed += CHUNK[1]
                self.buf = np.concatenate([self.buf, a])
                while self.buf_off + len(self.buf) >= self.next_i + SPLIT:
                    s = self.next_i - self.buf_off
                    self.sdk.run_chunk(self.buf[s:s + SPLIT], CHUNK)
                    self.next_i += STEP
                cut = self.next_i - self.buf_off
                if cut > 0:
                    self.buf = self.buf[cut:]
                    self.buf_off += cut
        except Exception:  # noqa: BLE001
            log.exception("feeder failed")
            self.running = False

    def close(self):
        self.running = False
        self.sdk.stop_event.set()
        for t in self.sdk.thread_list:
            t.join(timeout=5)
        self.feeder.join(timeout=5)


class _QueueTrack(MediaStreamTrack):
    def __init__(self):
        super().__init__()
        self.q = asyncio.Queue()

    async def recv(self):
        return await self.q.get()


class VideoTrack(_QueueTrack):
    kind = "video"


class AudioTrack(_QueueTrack):
    kind = "audio"


class Session:
    def __init__(self, sid, stream, pc):
        self.sid, self.stream, self.pc = sid, stream, pc
        self.video, self.audio = VideoTrack(), AudioTrack()
        self.born = time.time()
        self.player = None
        self.underruns = 0

    async def play(self):
        """Phát 25 khung/giây theo đồng hồ tuyệt đối; mỗi khung đi kèm 2 khung âm thanh 20 ms."""
        st = self.stream
        while st.running and st.out_q.qsize() < PREBUF:
            await asyncio.sleep(0.01)
        t0 = time.perf_counter()
        n = 0
        last = None
        while st.running:
            delay = t0 + n * 0.04 - time.perf_counter()
            if delay > 0:
                await asyncio.sleep(delay)
            try:
                img, audio, is_speech, idx = st.out_q.get_nowait()
                with st.lock:
                    if is_speech:
                        st.speech_inflight = max(st.speech_inflight - 1, 0)
                        if idx < st.mute_before:  # khung thứ idx (đếm từ 1) = khung nạp thứ idx-1
                            audio = np.zeros(SPF, np.float32)
                        if st.speech_t0 is not None and idx >= st.mute_before:  # khung giọng nói đầu tiên được phát (không tính khung đã tắt tiếng)
                            log.info("speech start latency_ms=%d", (time.perf_counter() - st.speech_t0) * 1000)
                            st.speech_t0 = None
                last = img
                st.played += 1
            except queue.Empty:
                self.underruns += 1
                img, audio = last, np.zeros(SPF, np.float32)
            if img is not None:
                vf = VideoFrame.from_ndarray(img, format="rgb24")
                vf.pts, vf.time_base = n * 3600, fractions.Fraction(1, 90000)
                self.video.q.put_nowait(vf)
            pcm = (np.clip(audio, -1, 1) * 32767).astype(np.int16)
            for h in range(2):
                af = AudioFrame(format="s16", layout="mono", samples=SPF // 2)
                af.planes[0].update(pcm[h * SPF // 2:(h + 1) * SPF // 2].tobytes())
                af.sample_rate = SR
                af.pts, af.time_base = (2 * n + h) * (SPF // 2), fractions.Fraction(1, SR)
                self.audio.q.put_nowait(af)
            n += 1
            if n % 50 == 0 and os.environ.get("DITTO_DEBUG") == "1":
                log.info("n=%d fed=%d emitted=%d played=%d out_q=%d vq=%d aq=%d speech=%d skipped=%d under=%d",
                         n, st.fed, st.emitted, st.played, st.out_q.qsize(), self.video.q.qsize(), self.audio.q.qsize(),
                         len(st.speech), st.skipped, self.underruns)


# ---------------------------------------------------------------------------------------------
def ok(data=None):
    return web.json_response({"code": 0, "msg": "ok", "data": data})


def err(msg):
    return web.json_response({"code": -1, "msg": msg})


@web.middleware
async def token_guard(request, handler):
    if not API_TOKEN or request.remote in LOCAL or request.headers.get("X-Avatar-Token", "") == API_TOKEN:
        return await handler(request)
    return web.json_response({"code": -1, "msg": "unauthorized"}, status=401)


class App:
    def __init__(self, args):
        sys.path.insert(0, args.ditto_home)
        from stream_pipeline_online import StreamSDK  # noqa: E402

        cfg = f"{args.ditto_home}/checkpoints/ditto_cfg/v0.4_hubert_cfg_trt_online.pkl"
        t = time.time()
        self.sdk = StreamSDK(cfg, args.trt_dir)
        log.info("Ditto loaded in %.1fs", time.time() - t)
        self.args = args
        self.sessions = {}
        self.busy = asyncio.Lock()

    def get(self, sid):
        return self.sessions.get(str(sid))

    async def offer(self, request):
        params = await request.json()
        async with self.busy:
            if self.sessions:
                return err("reached maximum session")  # 1 phiên/GPU: L4 đã chạy ~85% cho một luồng
            sid = uuid.uuid4().hex[:12]
            loop = asyncio.get_running_loop()
            stream = await loop.run_in_executor(None, DittoStream, self.sdk, self.args.source, self.args.emo)
            pc = RTCPeerConnection(RTCConfiguration(iceServers=[RTCIceServer(urls=self.args.stun)]))
            s = Session(sid, stream, pc)
            self.sessions[sid] = s

        @pc.on("connectionstatechange")
        async def _state():
            log.info("session %s connection %s", sid, pc.connectionState)
            if pc.connectionState in ("failed", "closed"):
                await self.close(sid)

        pc.addTrack(s.audio)
        pc.addTrack(s.video)
        await pc.setRemoteDescription(RTCSessionDescription(sdp=params["sdp"], type=params["type"]))
        await pc.setLocalDescription(await pc.createAnswer())
        s.player = asyncio.create_task(s.play())
        return web.json_response({"sdp": pc.localDescription.sdp, "type": pc.localDescription.type, "sessionid": sid})

    async def close(self, sid):
        s = self.sessions.pop(str(sid), None)
        if s is None:
            return False
        if s.player:
            s.player.cancel()
        await asyncio.get_running_loop().run_in_executor(None, s.stream.close)
        await s.pc.close()
        log.info("session %s closed (skipped %d, underruns %d)", sid, s.stream.skipped, s.underruns)
        return True

    async def humanaudio(self, request):
        form = await request.post()
        s = self.get(form.get("sessionid", ""))
        if s is None:
            return err("session not found")
        data, sr = sf.read(io.BytesIO(form["file"].file.read()), dtype="float32", always_2d=True)
        audio = data.mean(axis=1)
        if sr != SR:
            audio = librosa.resample(audio, orig_sr=sr, target_sr=SR)
        s.stream.add_speech(audio)
        return ok()

    async def interrupt_talk(self, request):
        s = self.get((await request.json()).get("sessionid", ""))
        if s is None:
            return err("session not found")
        s.stream.interrupt()
        return ok()

    async def is_speaking(self, request):
        s = self.get((await request.json()).get("sessionid", ""))
        if s is None:
            return err("session not found")
        return ok(s.stream.speaking())

    async def nod(self, request):
        s = self.get((await request.json()).get("sessionid", ""))
        if s is None:
            return err("session not found")
        return ok({"nodded": s.stream.nod()})

    async def close_session(self, request):
        sid = str((await request.json()).get("sessionid", ""))
        return ok({"closed": await self.close(sid)})

    async def admin_sessions(self, _request):
        items = [{"sessionid": s.sid, "speaking": s.stream.speaking(), "age_s": int(time.time() - s.born),
                  "skipped": s.stream.skipped, "underruns": s.underruns, "nods": s.stream.nods} for s in self.sessions.values()]
        return ok({"sessions": items})

    async def reaper(self, _app):
        async def loop():
            while True:
                await asyncio.sleep(60)
                for sid, s in list(self.sessions.items()):
                    if time.time() - s.born > MAX_AGE_S or not s.stream.running:
                        log.warning("closing session %s (age/feeder)", sid)
                        await self.close(sid)

        _app["reaper"] = asyncio.get_running_loop().create_task(loop())


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--source", required=True, help="ảnh người phỏng vấn (miệng ngậm, mắt mở)")
    p.add_argument("--port", type=int, default=8010)
    p.add_argument("--emo", type=int, default=int(os.environ.get("DITTO_EMO", "4")))
    p.add_argument("--ditto_home", default=os.path.expanduser("~/ditto"))
    p.add_argument("--trt_dir", default=os.path.expanduser("~/ditto/checkpoints/ditto_trt_l4"))
    p.add_argument("--stun", default="stun:stun.l.google.com:19302")
    args = p.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    if not API_TOKEN:
        log.warning("LT_API_TOKEN trống: KHÔNG kiểm token (chỉ dùng khi thử trên máy riêng)")
    a = App(args)
    app = web.Application(middlewares=[token_guard], client_max_size=32 * 1024 * 1024)
    app.router.add_post("/offer", a.offer)
    app.router.add_post("/humanaudio", a.humanaudio)
    app.router.add_post("/interrupt_talk", a.interrupt_talk)
    app.router.add_post("/is_speaking", a.is_speaking)
    app.router.add_post("/nod", a.nod)
    app.router.add_post("/close_session", a.close_session)
    app.router.add_get("/api/admin/sessions", a.admin_sessions)
    app.on_startup.append(a.reaper)
    web.run_app(app, host="0.0.0.0", port=args.port, access_log=None)


if __name__ == "__main__":
    main()
