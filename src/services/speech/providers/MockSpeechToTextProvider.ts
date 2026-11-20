// Tác dụng: STT giả cho test.
import { injectable } from 'tsyringe';
import { ISpeechToTextProvider, TranscribeInput, TranscribeResult } from './ISpeechToTextProvider';

// Dung khi NODE_ENV=test. Buffer chua marker __EMPTY__ -> gia lap "khong nghe thay loi noi".
export const MOCK_EMPTY_MARKER = '__EMPTY__';

@injectable()
export class MockSpeechToTextProvider implements ISpeechToTextProvider {
  async transcribe(input: TranscribeInput): Promise<TranscribeResult> {
    if (input.audio.includes(MOCK_EMPTY_MARKER)) {
      return { text: '', provider: 'mock', model: 'mock-stt' };
    }
    const text = input.language === 'EN' ? 'This is a mock transcript.' : 'Đây là bản chữ giả lập.';
    return { text, provider: 'mock', model: 'mock-stt' };
  }
}
