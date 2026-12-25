// Tác dụng: Đọc lời thuyết minh thành giọng nói tiếng Việt bằng Google Cloud Text-to-Speech (Chirp3-HD), dùng
//   chung khoá dịch vụ với người phỏng vấn ảo (AVATAR_TTS_KEY_FILE, không có thì VERTEX_KEY_FILE). Lưu WAV vào
//   .cache/ theo hash (giọng + nội dung): chạy lại kịch bản không đổi chữ thì không gọi lại, không tốn thêm tiền.
//   Không in bất kỳ giá trị nào của .env.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleAuth } from 'google-auth-library';

const HERE = dirname(fileURLToPath(import.meta.url));
const BACKEND = resolve(HERE, '../../..');
export const SAMPLE_RATE = 24000;
export const VOICE = process.env.VIDEO_TTS_VOICE || 'vi-VN-Chirp3-HD-Charon';
const CACHE = join(HERE, '.cache');

let auth = null;
let project = '';

async function ensureAuth() {
  if (auth) return;
  dotenv.config({ path: join(BACKEND, '.env'), quiet: true });
  const raw = process.env.AVATAR_TTS_KEY_FILE || process.env.VERTEX_KEY_FILE || '';
  const keyFilename = raw ? (isAbsolute(raw) ? raw : resolve(BACKEND, raw)) : undefined;
  auth = new GoogleAuth({ keyFilename, scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  project = process.env.AVATAR_TTS_PROJECT_ID || process.env.VERTEX_PROJECT_ID || (await auth.getProjectId().catch(() => ''));
}

/** Độ dài (giây) của WAV PCM 16 bit đơn kênh. */
export function wavSeconds(buf) {
  const byteRate = buf.readUInt32LE(28);
  let off = 12;
  while (off < buf.length - 8) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'data') return size / byteRate;
    off += 8 + size;
  }
  throw new Error('WAV không có khối data');
}

/** Trả về PCM 16 bit (Buffer, không header) của khối data. */
export function wavPcm(buf) {
  let off = 12;
  while (off < buf.length - 8) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'data') return buf.subarray(off + 8, off + 8 + size);
    off += 8 + size;
  }
  throw new Error('WAV không có khối data');
}

export function pcmToWav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SAMPLE_RATE, 24); h.writeUInt32LE(SAMPLE_RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Đọc một đoạn lời; trả { file, seconds }. Có trong cache thì không gọi mạng. */
export async function speak(text) {
  const key = createHash('sha256').update(`${VOICE}|${SAMPLE_RATE}|${text}`).digest('hex').slice(0, 24);
  const file = join(CACHE, `${key}.wav`);
  if (!existsSync(file)) {
    await ensureAuth();
    const token = await auth.getAccessToken();
    if (!token) throw new Error('Không lấy được access token cho Cloud TTS');
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    if (project) headers['x-goog-user-project'] = project;
    const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: VOICE.split('-').slice(0, 2).join('-'), name: VOICE },
        audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: SAMPLE_RATE },
      }),
    });
    if (!res.ok) throw new Error(`Cloud TTS HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    if (!data.audioContent) throw new Error('Cloud TTS không trả audio');
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, Buffer.from(data.audioContent, 'base64'));
  }
  return { file, seconds: wavSeconds(readFileSync(file)) };
}
