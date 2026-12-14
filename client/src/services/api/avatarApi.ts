// Tác dụng: API người phỏng vấn ảo (CALL-1 C4): trạng thái máy dựng hình, mở/đóng kết nối video (chuyển SDP qua
//   backend), đọc CÂU HIỆN TẠI của phiên (trình duyệt chỉ gửi questionId, không gửi văn bản), ngắt lời.
import { request } from '../../auth/apiClient';

export interface AvatarStatus {
  provider: string;
  // false: máy GPU tắt / lỗi / AVATAR_PROVIDER=disabled -> phòng gọi dùng ảnh tĩnh + giọng trình duyệt
  available: boolean;
  connected: boolean;
  iceServers: RTCIceServer[];
}

export interface AvatarSdp {
  sdp: string;
  type: 'offer' | 'answer';
}

export const avatarApi = {
  status: (sessionId: string) => request<AvatarStatus>(`interviews/${sessionId}/avatar/status`),

  open: (sessionId: string, offer: { sdp: string; type: 'offer' }) =>
    request<{ answer: AvatarSdp }>(`interviews/${sessionId}/avatar/session`, {
      method: 'POST',
      body: JSON.stringify({ sdp: offer.sdp, type: offer.type }),
    }),

  // keepalive: vẫn gửi được khi đang đóng tab (pagehide), để máy GPU không giữ phiên "ma"
  close: (sessionId: string, keepalive = false) =>
    request<{ closed: boolean }>(`interviews/${sessionId}/avatar/session`, { method: 'DELETE', keepalive }),

  // CLARIFY-1: part = CLARIFICATION -> doc loi lam ro moi nhat cua cau dang hoi (backend tu lay van ban).
  // CLOSE-1: part = FAREWELL -> doc loi cuoi cua cau ket vua tra loi (phien da sang cham diem).
  speak: (sessionId: string, questionId: string, language: 'VI' | 'EN', part?: 'QUESTION' | 'CLARIFICATION' | 'FAREWELL') =>
    request<{ durationMs: number }>(`interviews/${sessionId}/avatar/speak`, {
      method: 'POST',
      body: JSON.stringify(part ? { questionId, language, part } : { questionId, language }),
    }),

  interrupt: (sessionId: string) =>
    request<{ interrupted: boolean }>(`interviews/${sessionId}/avatar/interrupt`, { method: 'POST', body: JSON.stringify({}) }),

  // C5b: ứng viên ngừng một ý -> người phỏng vấn gật đầu (lỗi / bị bỏ qua -> nodded=false)
  nod: (sessionId: string) =>
    request<{ nodded: boolean }>(`interviews/${sessionId}/avatar/nod`, { method: 'POST', body: JSON.stringify({}) }),
};

export type AvatarApi = typeof avatarApi;
