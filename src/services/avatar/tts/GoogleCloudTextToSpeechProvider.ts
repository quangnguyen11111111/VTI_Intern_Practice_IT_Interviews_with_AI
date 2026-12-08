// Tác dụng: Đọc câu hỏi thành giọng nói bằng Google Cloud Text-to-Speech (REST `text:synthesize`, LINEAR16
//   16 kHz). Xác thực bằng service account (AVATAR_TTS_KEY_FILE, không có thì VERTEX_KEY_FILE, không có nữa
//   thì ADC của gcloud); tính tiền vào project GCP (credit), giọng theo AVATAR_TTS_VOICE_VI/EN.
// CALL-1 C3. Do o buoc C0: Chirp3-HD tao 12,8 giay audio mat ~2,5 giay.
import { injectable } from 'tsyringe';
import { GoogleAuth } from 'google-auth-library';
import { getEnv } from '../../../config/env';
import { ITextToSpeechProvider, SynthesizeInput, SynthesizeResult, TTS_SAMPLE_RATE, wavDurationMs } from './ITextToSpeechProvider';

const ENDPOINT = 'https://texttospeech.googleapis.com/v1/text:synthesize';

export class TextToSpeechError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = 'TextToSpeechError';
  }
}

@injectable()
export class GoogleCloudTextToSpeechProvider implements ITextToSpeechProvider {
  private auth: GoogleAuth | null = null;

  private getAuth(): GoogleAuth {
    if (!this.auth) {
      const env = getEnv();
      const keyFilename = env.AVATAR_TTS_KEY_FILE || env.VERTEX_KEY_FILE || undefined;
      this.auth = new GoogleAuth({ keyFilename, scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
    }
    return this.auth;
  }

  async synthesize(input: SynthesizeInput): Promise<SynthesizeResult> {
    const env = getEnv();
    const voice = input.language === 'EN' ? env.AVATAR_TTS_VOICE_EN : env.AVATAR_TTS_VOICE_VI;
    const languageCode = voice.split('-').slice(0, 2).join('-'); // vi-VN-Chirp3-HD-Aoede -> vi-VN
    const auth = this.getAuth();
    const token = await auth.getAccessToken();
    if (!token) throw new TextToSpeechError('no access token for Cloud TTS');
    const project = env.AVATAR_TTS_PROJECT_ID || env.VERTEX_PROJECT_ID || (await auth.getProjectId().catch(() => ''));

    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    if (project) headers['x-goog-user-project'] = project;
    let response: Response;
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          input: { text: input.text },
          voice: { languageCode, name: voice },
          audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: TTS_SAMPLE_RATE },
        }),
        signal: input.signal,
      });
    } catch (error) {
      throw new TextToSpeechError(`Cloud TTS unreachable: ${(error as Error).name}`);
    }
    if (!response.ok) throw new TextToSpeechError(`Cloud TTS HTTP ${response.status}`, response.status);
    const data = (await response.json()) as { audioContent?: string };
    if (!data.audioContent) throw new TextToSpeechError('Cloud TTS returned no audio');
    const audio = Buffer.from(data.audioContent, 'base64');
    return { audio, durationMs: wavDurationMs(audio), provider: 'google-cloud-tts', voice };
  }
}
