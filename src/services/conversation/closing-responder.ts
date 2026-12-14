// Tác dụng: Lượt câu kết (CLOSE-1): ứng viên hỏi lại nhà tuyển dụng → người phỏng vấn trả lời dựa trên JD (AI, có
//   hậu kiểm chống bịa) rồi chào kết bằng câu mẫu; không hỏi gì → chỉ chào kết (0 token).
/*
 * ĐỌC THEO LUỒNG (CLOSE-1, 14/12/2026)
 * ← Được gọi từ: ConversationService.answerTurn khi câu đang hỏi là câu kết (kind CLOSING), TRƯỚC planNext (lượt này
 *   luôn là FINISH: chuyển sang chấm điểm).
 * 1. hasNoQuestion (0 token): bỏ qua ("Không có câu hỏi") hoặc tin nhắn ngắn kiểu "không ạ", "dạ hết rồi, cảm ơn anh",
 *    "no, thanks" → chỉ chào kết.
 * 2. AI (interview-closing-prompt.ts, circuit `AI_CLOSING`, ≤ CLOSING_TIMEOUT_MS, không suy nghĩ): chỉ dùng thông tin
 *    trong JD (chức danh, cấp độ, kỹ năng bắt buộc, trách nhiệm, phúc lợi, địa điểm, hình thức). AI thấy không có câu
 *    hỏi thật → chỉ chào kết.
 * 3. Hậu kiểm 0 token (ungrounded): lời AI có con số không có trong JD / tin nhắn (lương, ngày, quy mô bịa) hoặc nói
 *    về điểm số / đậu trượt → bỏ, dùng câu mẫu "chưa có thông tin, hãy hỏi nhà tuyển dụng".
 *    AI lỗi / tắt / quá giờ → cũng câu mẫu đó, NHƯNG chỉ khi tin nhắn có dấu hiệu là câu hỏi (looksLikeQuestion);
 *    không có (vd lời cảm ơn dài) → chỉ chào kết, tránh nói "cảm ơn câu hỏi của bạn" khi ứng viên không hỏi gì;
 *    hỏi về kết quả ("em có đậu không") → câu mẫu PERFORMANCE_ANSWER (nhận xét có ngay sau buổi).
 * 4. Lời cuối = [trả lời] + FAREWELL (câu mẫu chào kết), lưu vào InterviewQuestion.interviewerReply của câu kết.
 */
import { AiUsageMetadata, IAiProvider } from '../../domain/interview/types';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { answerClosingSafely, ClosingFacts, compactFacts } from '../ai/interview-closing-prompt';
import { Line } from './interviewer-lines';

export const CLOSING_OPERATION = 'AI_CLOSING';
// Cung muc cho voi AI probe / lam ro / kiem tra lac de (Vertex do 14/12 trung vi 8-12 s).
export const CLOSING_TIMEOUT_MS = 12000;
// Tin nhan dai hon muc nay khong coi la "khong co cau hoi" bang luat 0 token (de AI xet).
const NO_QUESTION_MAX_WORDS = 16;

export const FAREWELL: Line = {
  vi: 'Cảm ơn bạn đã dành thời gian cho buổi phỏng vấn hôm nay. Nhận xét chi tiết cho từng câu sẽ có ngay sau đây. Chúc bạn một ngày tốt lành!',
  en: 'Thank you for your time today. Detailed feedback on each answer will be ready in a moment. Have a great day!',
};

export const UNKNOWN_ANSWER: Line = {
  vi: 'Cảm ơn câu hỏi của bạn. Phần này mình chưa có đủ thông tin trong mô tả công việc để trả lời chính xác, khi phỏng vấn thật bạn nên hỏi trực tiếp nhà tuyển dụng nhé.',
  en: "Thanks for the question. I don't have enough information in the job description to answer that accurately; in a real interview it is a good one to ask the recruiter.",
};

export const PERFORMANCE_ANSWER: Line = {
  vi: 'Phần nhận xét chi tiết cho từng câu trả lời sẽ hiện ngay sau buổi phỏng vấn, bạn xem ở đó nhé.',
  en: 'Detailed feedback on each of your answers will be shown right after the interview, so please check it there.',
};

export type ClosingReplyKind = 'NO_QUESTION' | 'ANSWERED' | 'FALLBACK';

export interface ClosingRequest {
  message: string;
  skipped: boolean;
  facts: ClosingFacts;
  language: 'VI' | 'EN';
}

export interface ClosingResult {
  kind: ClosingReplyKind;
  reply: Line;
  source: 'AI' | 'TEMPLATE';
  usage: AiUsageMetadata | null;
  // Chi de ghi log (ma ly do): loi AI hoac hau kiem tu choi.
  failure?: unknown;
  rejected?: boolean;
  durationMs?: number;
}

export interface ClosingDeps {
  aiProvider: IAiProvider;
  aiAvailability: AiAvailabilityService;
}

// Bo dau tieng Viet + chu thuong + bo dau cau, de so khop luat "khong co cau hoi".
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9?\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FILLER = '(?:(?:da|vang|em|minh|toi|anh|chi|a|ah|ak|oi|thi|hien|tai|hien tai|luc nay|bay gio)\\s+)*';
const VI_NO = new RegExp(
  `^${FILLER}(?:khong|ko|k|kh|chua|het)(?:\\s+(?:co|cau hoi|cau|hoi|gi|gi them|them|nua|a|ah|ak|oi|roi|dau|nao|y kien|thac mac))*(?:\\s+(?:cam on|thank|thanks).*)?$`
);
const EN_NO = /^(?:no|nope|nothing|none|not really|no questions?|i m good|im good|that s all|thats all|all good|no thanks?)(?:\s.*)?$/;
const THANKS_ONLY = /^(?:(?:da|vang|em|minh|toi)\s+)*(?:xin\s+)?(?:cam on|thank you|thanks)(?:\s+(?:anh|chi|ban|a|nhieu|rat nhieu|so much|very much|a lot))*$/;

// Buoc 1 (0 token): ung vien khong dat cau hoi nao.
export function hasNoQuestion(message: string, skipped: boolean): boolean {
  if (skipped || !message.trim()) return true;
  if (message.includes('?')) return false;
  const text = plain(message);
  if (text.split(' ').length > NO_QUESTION_MAX_WORDS) return false;
  return VI_NO.test(text) || EN_NO.test(text) || THANKS_ONLY.test(text);
}

const VI_QUESTION_CUE =
  /(?:^|\s)(?:gi|nao|sao|bao nhieu|bao gio|khi nao|o dau|may|lieu|xin hoi|cho (?:em|minh|toi) hoi|muon (?:biet|hoi)|co the (?:chia se|cho biet|noi)|hay khong|duoc khong)(?:\s|$)|(?:khong|chua)(?:\s+(?:a|ah|ak|nhi|vay))?$/;
const EN_QUESTION_CUE =
  /^(?:what|how|when|where|why|which|who|do|does|did|is|are|can|could|will|would|should|may)\b|\b(?:i d like to know|i would like to know|could you|can you|tell me)\b/;

// Hep co chu dich: "dac diem", "quy trinh danh gia", "what do you" KHONG duoc tinh la hoi ve ket qua.
const PERFORMANCE_ASK =
  /(?:^|\s)(?:diem so|may diem|bao nhieu diem|cham diem|dau khong|co dau|truot|ket qua (?:cua (?:em|minh|toi)|phong van)|nhan xet (?:ve )?(?:em|minh|toi)|danh gia (?:em|minh|toi)|(?:em|minh|toi) tra loi|how did i do|my score|did i pass|my performance)(?:\s|$)/;

// Ung vien hoi ve ket qua / diem cua minh (0 token); chi dung de chon cau mau khi AI khong tra loi duoc.
export function asksAboutPerformance(message: string): boolean {
  return PERFORMANCE_ASK.test(plain(message).replace(/\?/g, ' ').trim());
}

// Tin nhan co dau hieu la cau hoi (0 token). Chi dung de chon cau mau khi AI khong tra loi duoc.
export function looksLikeQuestion(message: string): boolean {
  if (message.includes('?')) return true;
  const text = plain(message);
  return VI_QUESTION_CUE.test(text) || EN_QUESTION_CUE.test(text);
}

const PERFORMANCE = /(điểm số|chấm điểm|đậu|trượt|\bđỗ\b|\bscores?\b|\bpass(?:ed)?\b|\bfail(?:ed)?\b|vòng sau|next round)/i;

// Buoc 3 (0 token): loi AI co con so khong co trong JD / tin nhan, hoac noi ve diem / dau truot -> khong dung.
export function ungroundedReply(reply: Line, message: string, facts: ClosingFacts): boolean {
  const source = `${JSON.stringify(compactFacts(facts))} ${message}`;
  const known = new Set(source.match(/\d+/g) ?? []);
  for (const text of [reply.en, reply.vi]) {
    if (PERFORMANCE.test(text)) return true;
    for (const number of text.match(/\d+/g) ?? []) {
      if (!known.has(number)) return true;
    }
  }
  return false;
}

export function withFarewell(answer: Line | null): Line {
  if (!answer) return { ...FAREWELL };
  return { vi: `${answer.vi.trim()} ${FAREWELL.vi}`, en: `${answer.en.trim()} ${FAREWELL.en}` };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_CLOSING_TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export async function respondToClosing(deps: ClosingDeps, request: ClosingRequest): Promise<ClosingResult> {
  if (hasNoQuestion(request.message, request.skipped)) {
    return { kind: 'NO_QUESTION', reply: withFarewell(null), source: 'TEMPLATE', usage: null };
  }
  const fallback = (extra: Partial<ClosingResult> = {}): ClosingResult => ({
    kind: 'FALLBACK',
    reply: withFarewell(UNKNOWN_ANSWER),
    source: 'TEMPLATE',
    usage: null,
    ...extra,
  });
  // AI khong tra loi duoc: tin nhan khong giong cau hoi (vd loi cam on dai) -> chi chao ket.
  const unanswered = (extra: Partial<ClosingResult> = {}): ClosingResult => {
    if (asksAboutPerformance(request.message)) return { ...fallback(extra), reply: withFarewell(PERFORMANCE_ANSWER) };
    return looksLikeQuestion(request.message) ? fallback(extra) : { ...fallback(extra), reply: withFarewell(null) };
  };
  if (!deps.aiProvider.extractDocument || !(await deps.aiAvailability.isAvailable(CLOSING_OPERATION))) return unanswered();

  const startedAt = Date.now();
  try {
    const result = await withTimeout(
      answerClosingSafely(deps.aiProvider, { message: request.message, facts: request.facts, language: request.language }),
      CLOSING_TIMEOUT_MS
    );
    await deps.aiAvailability.recordSuccess(CLOSING_OPERATION);
    if (!result.data.hasQuestion) {
      return { kind: 'NO_QUESTION', reply: withFarewell(null), source: 'TEMPLATE', usage: result.audit };
    }
    if (ungroundedReply(result.data.reply, request.message, request.facts)) {
      return fallback({ usage: result.audit, rejected: true, durationMs: Date.now() - startedAt });
    }
    return { kind: 'ANSWERED', reply: withFarewell(result.data.reply), source: 'AI', usage: result.audit };
  } catch (error) {
    await deps.aiAvailability.recordFailure(CLOSING_OPERATION).catch(() => undefined);
    return unanswered({ failure: error, durationMs: Date.now() - startedAt });
  }
}
