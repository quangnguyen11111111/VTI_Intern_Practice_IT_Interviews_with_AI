// Tác dụng: Đổi đoạn âm thanh VAD (Float32 16 kHz) thành file WAV PCM 16-bit để gửi /transcribe (CALL-1 C5).
//   Đoạn dài bị cắt thành nhiều phần ≤ MAX_WAV_SECONDS vì backend nhận tối đa 2 MB (16 kHz × 2 byte ≈ 65 giây).
export const VAD_SAMPLE_RATE = 16000;
export const MAX_WAV_SECONDS = 50;

/** Float32 [-1, 1] → WAV PCM 16-bit mono. */
export function encodeWav(samples: Float32Array, sampleRate = VAD_SAMPLE_RATE): Blob {
  const bytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + bytes);
  const view = new DataView(buffer);
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true); // kích thước khối fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte/giây
  view.setUint16(32, 2, true); // byte/mẫu
  view.setUint16(34, 16, true); // bit/mẫu
  ascii(36, 'data');
  view.setUint32(40, bytes, true);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** Cắt đoạn dài thành các phần ≤ maxSeconds (mỗi phần gửi /transcribe một lần, nối chữ theo thứ tự). */
export function splitSamples(samples: Float32Array, maxSeconds = MAX_WAV_SECONDS, sampleRate = VAD_SAMPLE_RATE): Float32Array[] {
  const size = Math.max(1, Math.floor(maxSeconds * sampleRate));
  const parts: Float32Array[] = [];
  for (let start = 0; start < samples.length; start += size) parts.push(samples.subarray(start, start + size));
  return parts;
}

export const durationMsOf = (samples: Float32Array, sampleRate = VAD_SAMPLE_RATE) => Math.round((samples.length / sampleRate) * 1000);
