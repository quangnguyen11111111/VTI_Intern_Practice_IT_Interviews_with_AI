// Tác dụng: Hợp đồng chung cho máy dựng hình người phỏng vấn ảo (LiveTalking / Disabled / Mock) và lỗi
//   `AvatarRendererError`. Đổi máy dựng hình chỉ bằng env AVATAR_PROVIDER (xem config/di.ts).
// CALL-1 C3: backend la ben DUY NHAT noi chuyen voi may dung hinh (trinh duyet chi nhan video WebRTC).
// rendererSessionId la id phien BEN MAY DUNG HINH, khong bao gio tra ve trinh duyet.

export interface AvatarSdp {
  sdp: string;
  type: 'offer' | 'answer';
}

export interface AvatarAudio {
  buffer: Buffer;
  mimeType: 'audio/wav';
}

export interface AvatarHealth {
  ok: boolean;
  sessions: number;
}

export type AvatarRendererErrorCode =
  | 'UNREACHABLE' // khong goi duoc (VM tat, timeout, sai token)
  | 'BUSY' // het cho (LiveTalking --max_session)
  | 'SESSION_NOT_FOUND' // phien ben may dung hinh da mat (VM khoi dong lai, ket noi WebRTC dong)
  | 'REJECTED'; // may dung hinh tra loi loi khac

export class AvatarRendererError extends Error {
  constructor(public readonly code: AvatarRendererErrorCode, message: string) {
    super(message);
    this.name = 'AvatarRendererError';
  }
}

export interface IAvatarRenderer {
  readonly name: 'livetalking' | 'disabled' | 'mock';
  health(signal?: AbortSignal): Promise<AvatarHealth>;
  openSession(offer: AvatarSdp, signal?: AbortSignal): Promise<{ answer: AvatarSdp; rendererSessionId: string }>;
  speak(rendererSessionId: string, audio: AvatarAudio, signal?: AbortSignal): Promise<void>;
  interrupt(rendererSessionId: string, signal?: AbortSignal): Promise<void>;
  /** C5b: gật đầu một lần (ứng viên ngừng một ý). false = máy dựng hình bỏ qua (đang nói / vừa gật). */
  nod(rendererSessionId: string, signal?: AbortSignal): Promise<boolean>;
  isSpeaking(rendererSessionId: string, signal?: AbortSignal): Promise<boolean>;
  closeSession(rendererSessionId: string, signal?: AbortSignal): Promise<void>;
}
