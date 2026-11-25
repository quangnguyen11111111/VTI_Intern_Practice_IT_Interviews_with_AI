// Tác dụng: Giọng nói → chữ cho câu hiện tại: kiểm magic bytes, kiểm câu hiện tại, circuit
//   `transcribe`, hạn mức SttQuotaService; không lưu/log audio hay bản chữ.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: controllers/speech.controller.ts (POST /interviews/:id/transcribe, multipart `audio`).
 * transcribe: acceptAudio (magic bytes) → câu hỏi phải là câu đang hỏi → cầu dao `transcribe` → SttQuotaService.reserve
 * → provider STT (STT_PROVIDER) → postProcessTranscript. Lỗi thì release quota. Chữ trả về để người dùng sửa rồi mới gửi lượt.
 * → Đọc tiếp: speech/providers/GeminiSpeechToTextProvider.ts, speech/transcript.ts. Mục 3.9 trong tài liệu.
 */
import { createHash } from 'node:crypto';
import { inject, injectable } from 'tsyringe';
import { AppError } from '../../utils/AppError';
import { logger } from '../../infrastructure/logging/logger';
import { getEnv } from '../../config/env';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import SkillNode from '../../models/skill-node.model';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { acceptAudio } from './audio-validation';
import { ISpeechToTextProvider, TranscribeLanguage } from './providers/ISpeechToTextProvider';
import { SttQuotaService } from '../quota/SttQuotaService';
import { TRANSCRIBE_PROMPT_VERSION } from './transcribe-prompt';
import { buildTranscriptionHints, postProcessTranscript } from './transcript';

export const TRANSCRIBE_OPERATION = 'transcribe';

export interface TranscribeRequest {
  sessionId: string;
  userId: string;
  questionId: string;
  language?: TranscribeLanguage;
  durationMs: number;
  file: { buffer: Buffer; mimetype: string; size: number };
}

export interface TranscribeResponse {
  transcript: string;
  language: TranscribeLanguage;
  provider: string;
  truncated: boolean;
}

const unavailable = () => new AppError('Chưa chuyển được giọng nói thành chữ, bạn hãy gõ câu trả lời', 503, 'STT_UNAVAILABLE');

// P4-21: chuyen loi noi cua ung vien thanh chu cho CAU HIEN TAI. Khong doi trang thai phien:
// ban chu tra ve o nhap de nguoi dung sua, roi moi gui qua POST /turns nhu binh thuong.
// Audio chi nam trong bo nho cua request; khong luu, khong log audio hay ban chu.
@injectable()
export class TranscriptionService {
  constructor(
    @inject('ISpeechToTextProvider') private readonly provider: ISpeechToTextProvider,
    @inject(AiAvailabilityService) private readonly availability: AiAvailabilityService,
    @inject(SttQuotaService) private readonly quota: SttQuotaService
  ) {}

  async transcribe(request: TranscribeRequest): Promise<TranscribeResponse> {
    if (request.durationMs > getEnv().STT_MAX_DURATION_MS) {
      throw new AppError('Bản ghi âm quá dài', 400, 'AUDIO_TOO_LONG');
    }
    const mimeType = acceptAudio(request.file.mimetype, request.file.buffer);
    if (!mimeType) {
      throw new AppError('Tệp ghi âm không hợp lệ', 415, 'UNSUPPORTED_AUDIO_TYPE');
    }

    const session = await InterviewSessionModel.findById(request.sessionId)
      .select('status setupData.language conversation.currentQuestionId')
      .lean();
    if (!session || session.status !== 'IN_PROGRESS' || session.conversation?.currentQuestionId !== request.questionId) {
      throw new AppError('Câu hỏi này không còn nhận câu trả lời', 409, 'STATE_CONFLICT');
    }
    const question = await InterviewQuestionModel.findOne({ _id: request.questionId, sessionId: request.sessionId, answeredAt: null })
      .select('skillIds expectedKeyPoints')
      .lean();
    if (!question) {
      throw new AppError('Câu hỏi này không còn nhận câu trả lời', 409, 'STATE_CONFLICT');
    }

    if (!(await this.availability.isAvailable(TRANSCRIBE_OPERATION))) throw unavailable();

    const reservation = await this.quota.reserve(request.userId);
    if (!reservation.reserved) {
      throw new AppError('Bạn đã dùng hết lượt chuyển giọng nói hôm nay', 429, 'STT_QUOTA_EXCEEDED');
    }

    const language: TranscribeLanguage = request.language ?? (session.setupData?.language === 'EN' ? 'EN' : 'VI');
    const hints = await this.hintsFor(question);
    const startedAt = Date.now();
    let raw: Awaited<ReturnType<ISpeechToTextProvider['transcribe']>>;
    try {
      raw = await this.provider.transcribe({
        audio: request.file.buffer,
        mimeType,
        language,
        hints,
        signal: AbortSignal.timeout(getEnv().STT_TIMEOUT_MS),
      });
    } catch (error) {
      await this.quota.release(request.userId, reservation.quotaDate);
      await this.availability.recordFailure(TRANSCRIBE_OPERATION);
      logger.warn('stt.failed', {
        resourceType: 'interview',
        resourceId: request.sessionId,
        audioBytes: request.file.size,
        durationMs: Date.now() - startedAt,
        reasonCode: typeof (error as AppError)?.code === 'string' ? (error as AppError).code : 'STT_PROVIDER_ERROR',
      });
      throw unavailable();
    }
    await this.availability.recordSuccess(TRANSCRIBE_OPERATION);

    const processed = postProcessTranscript(raw.text, request.durationMs);
    const logFields = {
      resourceType: 'interview' as const,
      resourceId: request.sessionId,
      provider: raw.provider,
      promptVersion: TRANSCRIBE_PROMPT_VERSION,
      audioBytes: request.file.size,
      audioMs: request.durationMs,
      durationMs: Date.now() - startedAt,
      textLength: processed.text.length,
      textHash: createHash('sha256').update(processed.text).digest('hex').slice(0, 16),
      totalTokens: raw.usage?.totalTokens ?? 0,
    };
    if (processed.suspect) logger.warn('stt.suspect_output', logFields);

    if (!processed.text) {
      await this.quota.release(request.userId, reservation.quotaDate);
      throw new AppError('Không nghe rõ lời nói, bạn thử nói lại gần mic hơn', 422, 'STT_EMPTY');
    }
    logger.info('stt.transcribed', logFields);
    return { transcript: processed.text, language, provider: raw.provider, truncated: processed.truncated };
  }

  private async hintsFor(question: { skillIds?: unknown[]; expectedKeyPoints?: Array<{ aliases?: string[] }> }) {
    const skillIds = (question.skillIds ?? []).map(String);
    const skills = skillIds.length
      ? await SkillNode.find({ _id: { $in: skillIds } }).select('name').lean()
      : [];
    const skillNames = skills.flatMap((skill) => {
      const name = (skill as { name?: { en?: string; vi?: string } }).name;
      return [name?.en ?? '', name?.vi ?? ''];
    });
    const aliases = (question.expectedKeyPoints ?? []).flatMap((kp) => kp.aliases ?? []);
    return buildTranscriptionHints(skillNames, aliases);
  }
}
