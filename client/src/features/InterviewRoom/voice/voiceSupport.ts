// Tác dụng: Phát hiện khả năng speechSynthesis/MediaRecorder, chọn mimetype ghi âm, hằng
//   MAX_RECORDING_MS (180s), tốc độ đọc, cờ VITE_VOICE_ENABLED.
// P4-21: phat hien kha nang doc (speechSynthesis) va ghi am (MediaRecorder) cua trinh duyet.

// Trung voi STT_MAX_DURATION_MS mac dinh cua backend.
export const MAX_RECORDING_MS = 180_000;
// Cac muc toc do doc cho nguoi dung chon (useVoicePrefs chap nhan 0.5-2).
export const VOICE_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
// Canh bao khi con 15 giay.
export const RECORDING_WARNING_MS = 15_000;

const RECORDING_MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function canRecord(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof (window as unknown as { MediaRecorder?: unknown }).MediaRecorder === 'function'
  );
}

export function pickRecordingMimeType(): string | null {
  if (!canRecord()) return null;
  const recorder = (window as unknown as { MediaRecorder: { isTypeSupported?: (mime: string) => boolean } }).MediaRecorder;
  return RECORDING_MIME_CANDIDATES.find((mime) => recorder.isTypeSupported?.(mime)) ?? null;
}

export function fileNameForMime(mime: string): string {
  const base = (mime || '').split(';', 1)[0].trim().toLowerCase();
  if (base === 'audio/ogg') return 'answer.ogg';
  if (base === 'audio/mp4') return 'answer.m4a';
  if (base === 'audio/mpeg') return 'answer.mp3';
  if (base === 'audio/wav') return 'answer.wav';
  return 'answer.webm';
}

// Mac dinh bat; dat VITE_VOICE_ENABLED=false de tat han tinh nang mic.
export function voiceFeatureEnabled(): boolean {
  return import.meta.env.VITE_VOICE_ENABLED !== 'false';
}
