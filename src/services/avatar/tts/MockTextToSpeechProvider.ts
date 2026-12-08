// Tác dụng: TTS giả cho test: trả WAV im lặng dài 60 ms mỗi ký tự, không gọi mạng. Văn bản chứa
//   `MOCK_TTS_FAIL_MARKER` thì ném lỗi (giả lập Cloud TTS hỏng).
import { injectable } from 'tsyringe';
import { ITextToSpeechProvider, SynthesizeInput, SynthesizeResult, TTS_SAMPLE_RATE } from './ITextToSpeechProvider';

export const MOCK_TTS_FAIL_MARKER = '__TTS_FAIL__';

export function silentWav(durationMs: number): Buffer {
  const samples = Math.round((durationMs / 1000) * TTS_SAMPLE_RATE);
  const data = samples * 2;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(TTS_SAMPLE_RATE, 24);
  header.writeUInt32LE(TTS_SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data, 40);
  return Buffer.concat([header, Buffer.alloc(data)]);
}

@injectable()
export class MockTextToSpeechProvider implements ITextToSpeechProvider {
  static synthesized: Array<{ language: string; textLength: number }> = [];

  async synthesize(input: SynthesizeInput): Promise<SynthesizeResult> {
    if (input.text.includes(MOCK_TTS_FAIL_MARKER)) throw new Error('mock tts failure');
    MockTextToSpeechProvider.synthesized.push({ language: input.language, textLength: input.text.length });
    const durationMs = input.text.length * 60;
    return { audio: silentWav(durationMs), durationMs, provider: 'mock', voice: `mock-${input.language}` };
  }
}
