// Tác dụng: Kết nối video tới người phỏng vấn ảo (CALL-1 C4): hỏi trạng thái máy dựng hình, tạo WebRTC chỉ nhận
//   (video + tiếng), chuyển SDP qua backend, đọc câu hiện tại, ngắt lời, gật đầu (C5b), đóng kết nối. Lỗi ở bất kỳ bước nào -> "fallback"
//   (phòng gọi dùng ảnh tĩnh + giọng trình duyệt; buổi phỏng vấn vẫn chạy và chấm điểm như thường).
/*
 * ĐỌC THEO LUỒNG
 * ← Được dùng bởi: ConversationRoom (chế độ gọi video).
 * connect: GET /avatar/status → RTCPeerConnection recvonly → offer → POST /avatar/session → answer → "connected" = live.
 * speak(questionId): POST /avatar/speak (backend tự lấy văn bản câu ĐANG HỎI, Cloud TTS → máy GPU) → trả durationMs
 *   → coi như "đang nói" trong durationMs + SPEAK_LEAD_MS (giọng ra trễ ~1–3 giây so với lúc gửi, đo ở C3/D1).
 * nod(): POST /avatar/nod khi ứng viên ngừng một ý (gọi từ useTurnTaking.onPause), cách nhau ≥ NOD_GAP_MS.
 * → Server tương ứng: backend/src/services/avatar/AvatarService.ts.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { avatarApi, type AvatarApi } from '../../../services/api/avatarApi';

export type AvatarCallPhase = 'idle' | 'connecting' | 'live' | 'fallback';
export type AvatarFallbackReason = 'unsupported' | 'unavailable' | 'connect-failed' | 'dropped' | 'error';

export const SPEAK_LEAD_MS = 2500;
// C5b: tối thiểu giữa hai lần gật (backend chặn 3 s, máy GPU chặn thêm khi đang nói / vừa gật)
export const NOD_GAP_MS = 4000;
const CONNECT_TIMEOUT_MS = 15000;
const ICE_GATHER_TIMEOUT_MS = 3000;

export interface AvatarCallDeps {
  api?: AvatarApi;
  createPeer?: (config: RTCConfiguration) => RTCPeerConnection;
  connectTimeoutMs?: number;
}

export const webrtcSupported = (): boolean =>
  typeof window !== 'undefined' && typeof (window as { RTCPeerConnection?: unknown }).RTCPeerConnection === 'function';

// Chờ trình duyệt gom xong ICE candidate (offer gửi một lần, máy GPU không nhận trickle ICE).
function waitIceGathering(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, timeoutMs);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        resolve();
      }
    });
  });
}

export function useAvatarCall(sessionId: string, deps: AvatarCallDeps = {}) {
  const api = deps.api ?? avatarApi;
  const createPeer = deps.createPeer;
  const connectTimeoutMs = deps.connectTimeoutMs ?? CONNECT_TIMEOUT_MS;
  const [phase, setPhase] = useState<AvatarCallPhase>('idle');
  const [reason, setReason] = useState<AvatarFallbackReason | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false);
  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const openedRef = useRef(false);
  const phaseRef = useRef<AvatarCallPhase>('idle');
  const speakTimerRef = useRef<number | undefined>(undefined);
  const connectTimerRef = useRef<number | undefined>(undefined);

  const setPhaseBoth = (next: AvatarCallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  // Đóng kết nối ở trình duyệt + báo backend (backend đóng phiên trên máy GPU). keepalive khi đang rời trang.
  const teardown = useCallback(
    (keepalive = false) => {
      window.clearTimeout(speakTimerRef.current);
      window.clearTimeout(connectTimerRef.current);
      const pc = pcRef.current;
      pcRef.current = null;
      pc?.close();
      setStream(null);
      setSpeaking(false);
      if (openedRef.current) {
        openedRef.current = false;
        void api.close(sessionId, keepalive).catch(() => undefined);
      }
    },
    [api, sessionId]
  );

  const toFallback = useCallback(
    (why: AvatarFallbackReason) => {
      teardown();
      setReason(why);
      setPhaseBoth('fallback');
    },
    [teardown]
  );

  // Màn hình chờ: chỉ hỏi máy dựng hình có sẵn sàng không (không mở kết nối).
  const check = useCallback(async (): Promise<boolean> => {
    if (!webrtcSupported() && !createPeer) return false;
    try {
      return (await api.status(sessionId)).available;
    } catch {
      return false;
    }
  }, [api, sessionId, createPeer]);

  const connect = useCallback(async () => {
    if (phaseRef.current === 'connecting' || phaseRef.current === 'live') return;
    if (!webrtcSupported() && !createPeer) return toFallback('unsupported');
    setReason(null);
    setPhaseBoth('connecting');
    try {
      const status = await api.status(sessionId);
      if (!status.available) return toFallback('unavailable');
      const config: RTCConfiguration = { iceServers: status.iceServers };
      const pc = createPeer ? createPeer(config) : new RTCPeerConnection(config);
      pcRef.current = pc;
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });
      pc.ontrack = (event) => {
        // Máy GPU gửi hình + tiếng chung một stream (cùng msid) -> trình duyệt tự khớp tiếng với hình
        if (pcRef.current === pc && event.streams[0]) setStream(event.streams[0]);
      };
      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        if (pc.connectionState === 'connected') {
          window.clearTimeout(connectTimerRef.current);
          setPhaseBoth('live');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          toFallback(phaseRef.current === 'live' ? 'dropped' : 'connect-failed');
        }
      };
      connectTimerRef.current = window.setTimeout(() => {
        if (pcRef.current === pc && phaseRef.current === 'connecting') toFallback('connect-failed');
      }, connectTimeoutMs);
      await pc.setLocalDescription(await pc.createOffer());
      await waitIceGathering(pc, ICE_GATHER_TIMEOUT_MS);
      if (pcRef.current !== pc || !pc.localDescription) return;
      const { answer } = await api.open(sessionId, { sdp: pc.localDescription.sdp, type: 'offer' });
      openedRef.current = true;
      if (pcRef.current !== pc) {
        // Người dùng rời / chuyển sang chat trong lúc đang mở: đóng phiên vừa mở trên máy GPU
        openedRef.current = false;
        void api.close(sessionId).catch(() => undefined);
        return;
      }
      await pc.setRemoteDescription(answer);
    } catch {
      toFallback('error');
    }
  }, [api, sessionId, createPeer, connectTimeoutMs, toFallback]);

  /** Đọc câu hiện tại bằng người phỏng vấn ảo. false = không đọc được (client tự đọc bằng giọng trình duyệt). */
  const speak = useCallback(
    async (questionId: string, lang: 'vi' | 'en', part?: 'CLARIFICATION' | 'FAREWELL'): Promise<boolean> => {
      if (phaseRef.current !== 'live') return false;
      try {
        const language = lang === 'en' ? 'EN' : 'VI';
        const { durationMs } = await (part
          ? api.speak(sessionId, questionId, language, part)
          : api.speak(sessionId, questionId, language));
        window.clearTimeout(speakTimerRef.current);
        setSpeaking(true);
        speakTimerRef.current = window.setTimeout(() => setSpeaking(false), durationMs + SPEAK_LEAD_MS);
        return true;
      } catch {
        // Máy GPU lỗi / backend khởi động lại (AVATAR_SESSION_NOT_OPEN): chuyển dự phòng, không chặn buổi phỏng vấn
        toFallback('dropped');
        return false;
      }
    },
    [api, sessionId, toFallback]
  );

  const interrupt = useCallback(() => {
    window.clearTimeout(speakTimerRef.current);
    setSpeaking(false);
    if (phaseRef.current === 'live') void api.interrupt(sessionId).catch(() => undefined);
  }, [api, sessionId]);

  // Cử chỉ phụ: chỉ khi đang có video thật và người phỏng vấn không nói; lỗi thì bỏ qua (KHÔNG chuyển dự phòng)
  const lastNodRef = useRef(0);
  const nod = useCallback(() => {
    if (phaseRef.current !== 'live' || speakingRef.current) return;
    const now = Date.now();
    if (now - lastNodRef.current < NOD_GAP_MS) return;
    lastNodRef.current = now;
    void api.nod(sessionId).catch(() => undefined);
  }, [api, sessionId]);

  const hangup = useCallback(() => {
    teardown();
    setReason(null);
    setPhaseBoth('idle');
  }, [teardown]);

  // Rời trang / đóng tab / unmount: đóng kết nối, báo backend bằng keepalive
  useEffect(() => {
    const onPageHide = () => teardown(true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      teardown(true);
    };
  }, [teardown]);

  return { phase, reason, stream, speaking, check, connect, speak, interrupt, nod, hangup };
}

export type AvatarCall = ReturnType<typeof useAvatarCall>;
