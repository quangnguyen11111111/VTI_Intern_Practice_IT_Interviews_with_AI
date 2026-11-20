// Tác dụng: `POST /interviews/:id/transcribe`: gọi TranscriptionService, trả bản chữ; không đổi trạng
//   thái phiên.
import { inject, injectable } from 'tsyringe';
import { Request, Response } from 'express';
import { catchAsync } from '../utils/catch-async';
import { AppError } from '../utils/AppError';
import { TranscriptionService } from '../services/speech/TranscriptionService';

@injectable()
export class SpeechController {
  constructor(@inject(TranscriptionService) private readonly transcription: TranscriptionService) {}

  /**
   * POST /api/v1/interviews/:id/transcribe (P4-21)
   * Chuyen loi noi thanh chu cho cau hien tai; khong doi trang thai phien.
   */
  transcribe = catchAsync(async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      throw new AppError('Thiếu tệp ghi âm', 400, 'INVALID_UPLOAD');
    }
    const { questionId, language, durationMs } = req.body;
    const data = await this.transcription.transcribe({
      sessionId: req.params.id as string,
      userId: req.user!._id.toString(),
      questionId,
      language,
      durationMs,
      file: { buffer: req.file.buffer, mimetype: req.file.mimetype, size: req.file.size },
    });
    res.status(200).json({ success: true, data });
  });
}
