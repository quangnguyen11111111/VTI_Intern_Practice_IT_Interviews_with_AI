// Tác dụng: Hợp đồng STT provider.
// P4-21: hop dong chung cho moi cach chuyen giong noi thanh chu (Gemini, Whisper tu chay, Mock).
// Doi nha cung cap chi bang env STT_PROVIDER (xem config/di.ts).

export type AudioMimeType = 'audio/webm' | 'audio/ogg' | 'audio/mp4' | 'audio/mpeg' | 'audio/wav';

export type TranscribeLanguage = 'VI' | 'EN';

export interface TranscribeInput {
  audio: Buffer;
  mimeType: AudioMimeType;
  language: TranscribeLanguage;
  // Thuat ngu co the xuat hien (ten ky nang cua cau hoi) — chi la goi y, khong phai chi dan.
  hints: string[];
  signal?: AbortSignal;
}

export interface TranscribeResult {
  text: string;
  provider: 'gemini' | 'whisper' | 'mock';
  model: string;
  usage?: { promptTokens: number; candidatesTokens: number; totalTokens: number };
}

export interface ISpeechToTextProvider {
  transcribe(input: TranscribeInput): Promise<TranscribeResult>;
}
