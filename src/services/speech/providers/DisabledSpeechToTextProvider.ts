// Tác dụng: STT bị tắt (báo lỗi khi gọi).
import { injectable } from 'tsyringe';
import { AppError } from '../../../utils/AppError';
import { ISpeechToTextProvider, TranscribeResult } from './ISpeechToTextProvider';

// STT_PROVIDER=disabled: client nhan 503 STT_UNAVAILABLE va an nut mic cho het phien.
@injectable()
export class DisabledSpeechToTextProvider implements ISpeechToTextProvider {
  async transcribe(): Promise<TranscribeResult> {
    throw new AppError('Tính năng chuyển giọng nói đang tắt', 503, 'STT_UNAVAILABLE');
  }
}
