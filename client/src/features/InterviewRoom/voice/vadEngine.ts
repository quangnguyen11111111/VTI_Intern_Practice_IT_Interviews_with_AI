// Tác dụng: Lớp bọc Silero VAD (@ricky0123/vad-web, CALL-1 C5): nghe micro, báo "bắt đầu nói" / "nói thật" (đủ dài) /
//   "ngừng nói" kèm đoạn âm thanh 16 kHz. Nạp động (chỉ tải ONNX Runtime khi bật mic tự động), tài nguyên tự host ở /vad/.
//   Micro bật khử tiếng vọng (echoCancellation) để giọng người phỏng vấn phát ra loa không bị coi là ứng viên nói.

export interface VadEvents {
  onSpeechStart: () => void;
  /** Đã nói đủ dài (minSpeechMs): không phải tiếng động ngắn. Dùng để ngắt lời người phỏng vấn. */
  onSpeechRealStart: () => void;
  /** Ngừng nói ≥ silenceMs. audio: Float32 16 kHz. */
  onSpeechEnd: (audio: Float32Array) => void;
  /** Tiếng động quá ngắn, không thành đoạn nói. */
  onMisfire: () => void;
}

export interface VadEngine {
  start: () => Promise<void>;
  pause: () => Promise<void>;
  destroy: () => Promise<void>;
}

export interface VadOptions {
  silenceMs: number;
}

export type VadFactory = (events: VadEvents, options: VadOptions) => Promise<VadEngine>;

export const VAD_ASSET_PATH = '/vad/';
export const DEFAULT_SILENCE_MS = 1500;

export const vadSupported = (): boolean =>
  typeof window !== 'undefined' &&
  typeof (window as { AudioWorkletNode?: unknown }).AudioWorkletNode === 'function' &&
  typeof WebAssembly === 'object' &&
  !!navigator.mediaDevices?.getUserMedia;

export const createMicVad: VadFactory = async (events, options) => {
  const { MicVAD } = await import('@ricky0123/vad-web');
  const vad = await MicVAD.new({
    model: 'v5',
    baseAssetPath: VAD_ASSET_PATH,
    onnxWASMBasePath: VAD_ASSET_PATH,
    // 1 luồng: không cần crossOriginIsolated / SharedArrayBuffer, không tạo worker blob: (CSP chỉ cần 'self')
    ortConfig: (ort) => {
      ort.env.wasm.numThreads = 1;
      ort.env.logLevel = 'error';
    },
    positiveSpeechThreshold: 0.5,
    negativeSpeechThreshold: 0.35,
    redemptionMs: options.silenceMs,
    preSpeechPadMs: 300,
    minSpeechMs: 400,
    startOnLoad: false,
    onSpeechStart: events.onSpeechStart,
    onSpeechRealStart: events.onSpeechRealStart,
    onSpeechEnd: events.onSpeechEnd,
    onVADMisfire: events.onMisfire,
  });
  return {
    start: () => vad.start(),
    pause: () => vad.pause(),
    destroy: () => vad.destroy(),
  };
};
