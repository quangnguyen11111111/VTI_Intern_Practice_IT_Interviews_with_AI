// Tác dụng: Người phỏng vấn ảo cho phiên hội thoại: mở/đóng kết nối video (chuyển SDP sang máy dựng hình), đọc
//   CÂU HIỆN TẠI của phiên (lời dẫn + câu hỏi → Cloud TTS → LiveTalking), ngắt lời, gật đầu, báo trạng thái để client
//   chọn video thật hay chế độ dự phòng. Không đổi trạng thái phiên, không chấm điểm.
/*
 * ĐỌC THEO LUỒNG (CALL-1 C3, 07/12/2026)
 * ← Được gọi từ: controllers/avatar.controller.ts (/interviews/:id/avatar/*).
 * status : AVATAR_PROVIDER + health máy dựng hình (cache 15 giây) + cầu dao `avatar` → available.
 * open   : phiên phải là ADAPTIVE, chưa kết thúc → đóng kết nối cũ của phiên/người dùng → renderer.openSession(offer)
 *          → nhớ (interviewId → rendererSessionId) trong bộ nhớ → trả SDP answer.
 * speak  : questionId phải là conversation.currentQuestionId → văn bản = interviewerLead + content theo ngôn ngữ
 *          (giống chữ hiện trên màn hình) → TTS (cache) → renderer.speak. Trình duyệt KHÔNG gửi văn bản tuỳ ý.
 *          CLARIFY-1: part = CLARIFICATION → văn bản = lời làm rõ mới nhất của câu đang hỏi (cũng lấy từ DB).
 *          CLOSE-1: part = FAREWELL → văn bản = lời cuối (interviewerReply) của câu kết VỪA trả lời; phiên lúc này đã sang
 *          EVALUATING nên không đòi IN_PROGRESS, chỉ đòi câu kết của chính phiên, trả lời trong FAREWELL_WINDOW_MS.
 * nod    : (C5b) gật đầu một lần khi ứng viên ngừng một ý; cách nhau ≥ NOD_MIN_INTERVAL_MS; lỗi → nodded=false,
 *          không bật cầu dao (cử chỉ phụ, không làm client chuyển chế độ dự phòng).
 * Máy dựng hình lỗi → 503 AVATAR_UNAVAILABLE + recordFailure: client chuyển sang ảnh tĩnh + giọng trình duyệt.
 * Bản đồ phiên nằm trong bộ nhớ (1 tiến trình backend là đủ cho đồ án); backend khởi động lại thì client mở lại.
 */
import { createHash } from 'node:crypto';
import { inject, singleton } from 'tsyringe';
import { AppError } from '../../utils/AppError';
import { getEnv } from '../../config/env';
import { logger } from '../../infrastructure/logging/logger';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { AvatarRendererError, AvatarSdp, IAvatarRenderer } from './providers/IAvatarRenderer';
import { ITextToSpeechProvider, SpeechLanguage, SynthesizeResult } from './tts/ITextToSpeechProvider';

export const AVATAR_OPERATION = 'avatar';
// Trinh duyet can ICE server de tao offer; TURN tren cung VM chua thong (nhat ky C2) nen chi dua STUN.
export const AVATAR_ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
const OPEN_STATUSES = new Set(['PENDING', 'GENERATING', 'IN_PROGRESS']);
// CLOSE-1: loi chao ket doc ngay sau luot cuoi; phien luc do dang cham (hoac cham xong / cham loi rat nhanh).
const FAREWELL_STATUSES = new Set(['EVALUATING', 'COMPLETED', 'FAILED']);
const FAREWELL_WINDOW_MS = 5 * 60 * 1000;
const HEALTH_TTL_MS = 15_000;
const TTS_CACHE_MAX = 64;
const SDP_MAX_LENGTH = 20_000;
// C5b: toi thieu giua hai lan gat (may dung hinh con chan rieng DITTO_NOD_GAP_S); goi /nod toi da 3 giay
export const NOD_MIN_INTERVAL_MS = 3000;
const NOD_TIMEOUT_MS = 3000;

interface AvatarConnection {
  rendererSessionId: string;
  userId: string;
  openedAt: number;
  lastNodAt?: number;
}

export interface AvatarStatus {
  provider: 'livetalking' | 'disabled';
  available: boolean;
  iceServers: typeof AVATAR_ICE_SERVERS;
  connected: boolean;
}

const unavailable = () => new AppError('Người phỏng vấn ảo đang tạm nghỉ, buổi phỏng vấn tiếp tục ở chế độ thường', 503, 'AVATAR_UNAVAILABLE');
const notOpen = () => new AppError('Chưa kết nối video với người phỏng vấn', 409, 'AVATAR_SESSION_NOT_OPEN');
const notCurrent = () => new AppError('Câu hỏi này không phải câu đang hỏi', 409, 'STATE_CONFLICT');

// singleton: ban do ket noi (interviewId -> phien may dung hinh) phai dung chung cho moi request.
@singleton()
export class AvatarService {
  private readonly connections = new Map<string, AvatarConnection>();
  private readonly ttsCache = new Map<string, SynthesizeResult>();
  private health: { ok: boolean; at: number } | null = null;

  constructor(
    @inject('IAvatarRenderer') private readonly renderer: IAvatarRenderer,
    @inject('ITextToSpeechProvider') private readonly tts: ITextToSpeechProvider,
    @inject(AiAvailabilityService) private readonly availability: AiAvailabilityService
  ) {}

  async status(sessionId: string): Promise<AvatarStatus> {
    const provider = getEnv().AVATAR_PROVIDER;
    const base = { provider, iceServers: AVATAR_ICE_SERVERS, connected: this.connections.has(sessionId) };
    if (provider === 'disabled') return { ...base, available: false };
    if (!(await this.availability.isAvailable(AVATAR_OPERATION))) return { ...base, available: false };
    return { ...base, available: await this.isHealthy() };
  }

  async open(input: { sessionId: string; userId: string; offer: AvatarSdp }): Promise<{ answer: AvatarSdp }> {
    if (input.offer.type !== 'offer' || input.offer.sdp.length > SDP_MAX_LENGTH || !input.offer.sdp.startsWith('v=0')) {
      throw new AppError('SDP offer không hợp lệ', 400, 'VALIDATION_ERROR');
    }
    const session = await InterviewSessionModel.findById(input.sessionId).select('status setupData.strategy').lean();
    if (!session || !OPEN_STATUSES.has(String(session.status)) || session.setupData?.strategy !== 'ADAPTIVE') {
      throw new AppError('Phiên này không dùng được người phỏng vấn ảo', 409, 'STATE_CONFLICT');
    }
    if (getEnv().AVATAR_PROVIDER === 'disabled' || !(await this.availability.isAvailable(AVATAR_OPERATION))) {
      throw unavailable();
    }

    // Moi phien / moi nguoi dung chi giu 1 ket noi: dong ket noi cu de may dung hinh khong giu phien "ma".
    for (const [interviewId, connection] of [...this.connections]) {
      if (interviewId === input.sessionId || connection.userId === input.userId) await this.closeConnection(interviewId, 'REPLACED');
    }

    const { answer, rendererSessionId } = await this.guard('open', input.sessionId, () => this.renderer.openSession(input.offer));
    this.connections.set(input.sessionId, { rendererSessionId, userId: input.userId, openedAt: Date.now() });
    logger.info('avatar.session_opened', { resourceType: 'interview', resourceId: input.sessionId, provider: this.renderer.name });
    return { answer };
  }

  async speak(input: {
    sessionId: string;
    questionId: string;
    language?: SpeechLanguage;
    // CLARIFY-1: CLARIFICATION = doc loi lam ro moi nhat cua cau dang hoi (ung vien vua hoi lai).
    // CLOSE-1: FAREWELL = doc loi cuoi cua cau ket vua tra loi (phien da sang cham diem).
    part?: 'QUESTION' | 'CLARIFICATION' | 'FAREWELL';
  }): Promise<{ durationMs: number }> {
    const connection = this.connections.get(input.sessionId);
    if (!connection) throw notOpen();
    if (input.part === 'FAREWELL') return this.speakFarewell(input.sessionId, input.questionId, input.language, connection.rendererSessionId);
    const session = await InterviewSessionModel.findById(input.sessionId)
      .select('status setupData.language conversation.currentQuestionId')
      .lean();
    if (!session || session.status !== 'IN_PROGRESS' || session.conversation?.currentQuestionId !== input.questionId) throw notCurrent();
    const question = await InterviewQuestionModel.findOne({ _id: input.questionId, sessionId: input.sessionId })
      .select('content interviewerLead clarifications')
      .lean();
    if (!question) throw notCurrent();
    const lastClarification = question.clarifications?.[question.clarifications.length - 1];
    if (input.part === 'CLARIFICATION' && !lastClarification) throw notCurrent();

    const language: SpeechLanguage = input.language ?? (session.setupData?.language === 'EN' ? 'EN' : 'VI');
    const key = language === 'EN' ? 'en' : 'vi';
    const text =
      input.part === 'CLARIFICATION'
        ? spokenText(null, lastClarification!.reply?.[key], getEnv().AVATAR_MAX_SPEAK_CHARS)
        : spokenText(question.interviewerLead?.[key], question.content?.[key], getEnv().AVATAR_MAX_SPEAK_CHARS);
    if (!text) throw notCurrent();

    const startedAt = Date.now();
    const speech = await this.synthesize(text, language, input.sessionId);
    await this.guard('speak', input.sessionId, () =>
      this.renderer.speak(connection.rendererSessionId, { buffer: speech.audio, mimeType: 'audio/wav' })
    );
    logger.info('avatar.spoke', {
      resourceType: 'interview',
      resourceId: input.sessionId,
      provider: speech.provider,
      textLength: text.length,
      textHash: hashText(text),
      audioMs: speech.durationMs,
      durationMs: Date.now() - startedAt,
    });
    return { durationMs: speech.durationMs };
  }

  // CLOSE-1: loi chao ket. Khong doi IN_PROGRESS (luot cau ket da chuyen phien sang EVALUATING), nhung chi doc dung loi
  // da luu o cau ket cua phien nay, vua tra loi xong (FAREWELL_WINDOW_MS) -> trinh duyet van khong gui van ban tuy y.
  private async speakFarewell(
    sessionId: string,
    questionId: string,
    requested: SpeechLanguage | undefined,
    rendererSessionId: string
  ): Promise<{ durationMs: number }> {
    const session = await InterviewSessionModel.findById(sessionId).select('status setupData.language').lean();
    if (!session || !FAREWELL_STATUSES.has(String(session.status))) throw notCurrent();
    const question = await InterviewQuestionModel.findOne({ _id: questionId, sessionId, kind: 'CLOSING' })
      .select('interviewerReply answeredAt')
      .lean();
    const answeredAt = question?.answeredAt ? new Date(question.answeredAt).getTime() : 0;
    if (!question?.interviewerReply || Date.now() - answeredAt > FAREWELL_WINDOW_MS) throw notCurrent();
    const language: SpeechLanguage = requested ?? (session.setupData?.language === 'EN' ? 'EN' : 'VI');
    const text = spokenText(null, question.interviewerReply[language === 'EN' ? 'en' : 'vi'], getEnv().AVATAR_MAX_SPEAK_CHARS);
    if (!text) throw notCurrent();
    const startedAt = Date.now();
    const speech = await this.synthesize(text, language, sessionId);
    await this.guard('speak', sessionId, () => this.renderer.speak(rendererSessionId, { buffer: speech.audio, mimeType: 'audio/wav' }));
    logger.info('avatar.spoke', {
      resourceType: 'interview',
      resourceId: sessionId,
      provider: speech.provider,
      textLength: text.length,
      textHash: hashText(text),
      audioMs: speech.durationMs,
      durationMs: Date.now() - startedAt,
    });
    return { durationMs: speech.durationMs };
  }

  async interrupt(sessionId: string): Promise<void> {
    const connection = this.connections.get(sessionId);
    if (!connection) throw notOpen();
    await this.guard('interrupt', sessionId, () => this.renderer.interrupt(connection.rendererSessionId));
  }

  // C5b: gat dau khi ung vien ngung mot y. Chi la cu chi phu: may dung hinh loi / ban moi chua co /nod thi tra
  // nodded=false, KHONG bat cau dao va KHONG 503 (client khong chuyen sang che do du phong vi mot cai gat).
  async nod(sessionId: string): Promise<{ nodded: boolean }> {
    const connection = this.connections.get(sessionId);
    if (!connection) throw notOpen();
    const now = Date.now();
    if (connection.lastNodAt !== undefined && now - connection.lastNodAt < NOD_MIN_INTERVAL_MS) return { nodded: false };
    connection.lastNodAt = now;
    try {
      return { nodded: await this.renderer.nod(connection.rendererSessionId, AbortSignal.timeout(NOD_TIMEOUT_MS)) };
    } catch (error) {
      logger.warn('avatar.failed', { resourceType: 'interview', resourceId: sessionId, reasonCode: `NOD_${error instanceof AvatarRendererError ? error.code : 'FAILED'}` });
      return { nodded: false };
    }
  }

  async close(sessionId: string): Promise<{ closed: boolean }> {
    if (!this.connections.has(sessionId)) return { closed: false };
    await this.closeConnection(sessionId, 'CLIENT_CLOSED');
    return { closed: true };
  }

  // Dong ket noi; loi phia may dung hinh khong chan nguoi dung (phien ben do se bi don theo tuoi).
  private async closeConnection(sessionId: string, reasonCode: string): Promise<void> {
    const connection = this.connections.get(sessionId);
    if (!connection) return;
    this.connections.delete(sessionId);
    try {
      await this.renderer.closeSession(connection.rendererSessionId);
    } catch (error) {
      logger.warn('avatar.failed', { resourceType: 'interview', resourceId: sessionId, reasonCode: errorCode(error, 'CLOSE') });
    }
    logger.info('avatar.session_closed', {
      resourceType: 'interview',
      resourceId: sessionId,
      reasonCode,
      durationMs: Date.now() - connection.openedAt,
    });
  }

  private async synthesize(text: string, language: SpeechLanguage, sessionId: string): Promise<SynthesizeResult> {
    const cacheKey = `${language}:${hashText(text)}`;
    const cached = this.ttsCache.get(cacheKey);
    if (cached) return cached;
    let result: SynthesizeResult;
    try {
      result = await this.tts.synthesize({ text, language, signal: AbortSignal.timeout(getEnv().AVATAR_TIMEOUT_MS) });
    } catch {
      logger.warn('avatar.failed', { resourceType: 'interview', resourceId: sessionId, reasonCode: 'TTS_FAILED' });
      throw unavailable();
    }
    if (this.ttsCache.size >= TTS_CACHE_MAX) this.ttsCache.delete(this.ttsCache.keys().next().value as string);
    this.ttsCache.set(cacheKey, result);
    return result;
  }

  // Goi may dung hinh: loi ket noi -> cau dao + 503 (client chuyen che do du phong); mat phien -> 409 de client mo lai.
  private async guard<T>(op: string, sessionId: string, call: () => Promise<T>): Promise<T> {
    try {
      const value = await call();
      await this.availability.recordSuccess(AVATAR_OPERATION);
      return value;
    } catch (error) {
      const code = errorCode(error, op.toUpperCase());
      logger.warn('avatar.failed', { resourceType: 'interview', resourceId: sessionId, reasonCode: code });
      if (error instanceof AvatarRendererError && error.code === 'SESSION_NOT_FOUND') {
        this.connections.delete(sessionId);
        throw notOpen();
      }
      if (error instanceof AvatarRendererError && error.code === 'BUSY') {
        throw new AppError('Người phỏng vấn ảo đang bận, bạn thử lại sau ít phút', 503, 'AVATAR_BUSY');
      }
      await this.availability.recordFailure(AVATAR_OPERATION);
      this.health = null;
      throw unavailable();
    }
  }

  private async isHealthy(): Promise<boolean> {
    if (this.health && Date.now() - this.health.at < HEALTH_TTL_MS) return this.health.ok;
    let ok = false;
    try {
      ok = (await this.renderer.health(AbortSignal.timeout(3000))).ok;
    } catch {
      ok = false;
    }
    this.health = { ok, at: Date.now() };
    return ok;
  }
}

// Giong chu tren man hinh phong hoi thoai: [loi dan, cau hoi].join(' ').
export function spokenText(lead: string | undefined | null, content: string | undefined | null, maxChars: number): string {
  const text = [lead, content].map((part) => (part ?? '').trim()).filter(Boolean).join(' ');
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const sentenceEnd = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return (sentenceEnd > maxChars / 2 ? cut.slice(0, sentenceEnd + 1) : cut).trim();
}

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function errorCode(error: unknown, fallback: string): string {
  if (error instanceof AvatarRendererError) return `RENDERER_${error.code}`;
  return `${fallback}_FAILED`.replace(/[^A-Z0-9_]/g, '_');
}
