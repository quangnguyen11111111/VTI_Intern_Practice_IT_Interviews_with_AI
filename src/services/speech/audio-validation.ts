// Tác dụng: Kiểm magic bytes khớp mimetype audio.
import { AudioMimeType } from './providers/ISpeechToTextProvider';

// P4-21: kiem tra file audio truoc khi gui cho provider. Mimetype do trinh duyet khai bao nen khong
// tin duoc; phai khop voi magic bytes cua noi dung that.

export const ACCEPTED_AUDIO_MIME_TYPES: readonly AudioMimeType[] = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
];

const ALIASES: Record<string, AudioMimeType> = {
  'audio/webm': 'audio/webm',
  'video/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/opus': 'audio/ogg',
  'audio/mp4': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/aac': 'audio/mp4',
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
};

// Bo tham so (vd ";codecs=opus"), ha chu thuong, gom bi danh.
export function normalizeAudioMime(mime: string): AudioMimeType | null {
  const base = (mime ?? '').split(';', 1)[0].trim().toLowerCase();
  return ALIASES[base] ?? null;
}

const ascii = (buf: Buffer, start: number, end: number) => buf.subarray(start, end).toString('latin1');

export function detectAudioMime(buf: Buffer): AudioMimeType | null {
  if (!buf || buf.length < 4) return null;
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'audio/webm';
  if (ascii(buf, 0, 4) === 'OggS') return 'audio/ogg';
  if (buf.length >= 12 && ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 12) === 'WAVE') return 'audio/wav';
  if (buf.length >= 8 && ascii(buf, 4, 8) === 'ftyp') return 'audio/mp4';
  if (ascii(buf, 0, 3) === 'ID3') return 'audio/mpeg';
  // Khung MPEG audio: 11 bit dong bo = 1.
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  return null;
}

// Tra ve kieu audio khi khai bao khop noi dung, nguoc lai null.
export function acceptAudio(declaredMime: string, buf: Buffer): AudioMimeType | null {
  const declared = normalizeAudioMime(declaredMime);
  const detected = detectAudioMime(buf);
  if (!declared || !detected || declared !== detected) return null;
  return detected;
}
