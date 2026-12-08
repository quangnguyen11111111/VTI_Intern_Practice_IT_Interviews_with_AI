// Tác dụng: Hợp đồng chung cho đọc văn bản thành giọng nói (Google Cloud TTS / Mock) dùng cho người phỏng vấn ảo.
//   Kết quả luôn là WAV PCM 16 kHz mono: đúng định dạng LiveTalking nhận ở /humanaudio.

export type SpeechLanguage = 'VI' | 'EN';

export interface SynthesizeInput {
  text: string;
  language: SpeechLanguage;
  signal?: AbortSignal;
}

export interface SynthesizeResult {
  audio: Buffer; // WAV (có header RIFF), PCM 16-bit, 16 kHz, mono
  durationMs: number;
  provider: 'google-cloud-tts' | 'mock';
  voice: string;
}

export interface ITextToSpeechProvider {
  synthesize(input: SynthesizeInput): Promise<SynthesizeResult>;
}

export const TTS_SAMPLE_RATE = 16_000;

// PCM 16-bit mono: 2 byte/mau. Bo qua 44 byte header WAV chuan.
export function wavDurationMs(wav: Buffer): number {
  return Math.max(0, Math.round(((wav.length - 44) / 2 / TTS_SAMPLE_RATE) * 1000));
}
