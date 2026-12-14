// Tác dụng: Trả lời khi ứng viên hỏi lại về câu hỏi (CLARIFY-1): giới hạn số lần, từ chối xin đáp án bằng câu
//   mẫu, gọi AI làm rõ (có circuit + timeout), hậu kiểm 0 token chặn lời làm rõ lộ ý chính / xác nhận đúng sai.
/*
 * ĐỌC THEO LUỒNG (CLARIFY-1, 14/12/2026)
 * ← Được gọi từ: ConversationService.answerTurn (TRƯỚC planNext; trả handled=false thì lượt đi tiếp như câu trả lời).
 * 1. clarification-detector.classifyMessage → ANSWER: không xử lý.
 * 2. Câu này đã có ≥ HARD_CAP lượt hỏi lại: AUTO → coi là câu trả lời; nút "Hỏi lại" → 429 CLARIFICATION_LIMIT.
 * 3. Hết lượt (MAX_CLARIFICATIONS_PER_QUESTION / _PER_SESSION): câu yếu (WEAK) → câu trả lời; còn lại → câu mẫu LIMIT.
 * 4. Xin đáp án / gợi ý (ANSWER_SEEKING) → câu mẫu DECLINED, 0 token, KHÔNG gọi AI.
 * 5. AI (interview-clarify-prompt.ts, circuit `AI_CLARIFY`, ≤ CLARIFY_TIMEOUT_MS):
 *      ANSWER        → AUTO: coi là câu trả lời; nút "Hỏi lại": câu mẫu nhắc lại câu hỏi.
 *      SEEKS_ANSWER  → DECLINED (lời AI qua hậu kiểm, không qua → câu mẫu).
 *      CLARIFY       → CLARIFIED (lời AI qua hậu kiểm, không qua → câu mẫu nhắc lại câu hỏi).
 *    AI lỗi / tắt / quá giờ → câu mẫu nhắc lại câu hỏi (kể cả WEAK: nhầm thì ứng viên bấm "Gửi lại như câu trả lời").
 * Hậu kiểm replyLeaks: lời làm rõ chứa alias của ý chính (alias KHÔNG có sẵn trong câu hỏi), hoặc trúng ý chính theo
 *   AnswerAssessor.keyPointReport, hoặc mở đầu kiểu xác nhận ("đúng rồi", "correct") → bị coi là lộ, thay câu mẫu.
 */
import { AppError } from '../../utils/AppError';
import { AiUsageMetadata, IAiProvider } from '../../domain/interview/types';
import { MAX_CLARIFICATIONS_PER_QUESTION, MAX_CLARIFICATIONS_PER_SESSION } from '../../domain/interview/constants';
import { normalize } from '../taxonomy/SkillNormalizer';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { clarifyQuestionSafely } from '../ai/interview-clarify-prompt';
import { AssessKeyPoint, keyPointReport } from './AnswerAssessor';
import { classifyMessage, ClarificationIntent, MessageClassification } from './clarification-detector';
import { Line } from './interviewer-lines';
import type { ClarificationOutcome, IInterviewQuestionClarification } from '../../models/interview-question.model';

export const CLARIFY_OPERATION = 'AI_CLARIFY';
// Test tay 14/12/2026 (Vertex): thuong 2-6 s, co lan > 8 s (buoi phong van mo phong: qua gio -> cau mau) -> 12 s.
export const CLARIFY_TIMEOUT_MS = 12000;
// Tong so lan (ke ca LIMIT) mot cau duoc ghi; qua muc nay khong ghi them de tranh mang phinh ra khi bi spam.
export const CLARIFICATION_HARD_CAP = MAX_CLARIFICATIONS_PER_QUESTION + 2;
const QUOTE_MAX = 280;

export interface ClarifyQuestion {
  content: { en: string; vi: string };
  expectedKeyPoints: AssessKeyPoint[];
  phase?: string | null;
  contextLabel?: { en?: string; vi?: string } | null;
  // Cau noi tiep: noi dung cau chinh (alias co trong cau chinh khong tinh la lo).
  parentText?: Array<string | null | undefined>;
  clarifications: Array<Pick<IInterviewQuestionClarification, 'ask' | 'reply' | 'outcome'>>;
}

export interface ClarifyRequest {
  message: string;
  intent: ClarificationIntent;
  inputMode: 'TEXT' | 'VOICE' | 'MIXED';
  question: ClarifyQuestion;
  sessionClarificationsUsed: number;
  language: 'VI' | 'EN';
  now: Date;
}

export type ClarifyResult =
  | { handled: false; usage: AiUsageMetadata | null }
  | {
      handled: true;
      entry: IInterviewQuestionClarification;
      usage: AiUsageMetadata | null;
      // LIMIT khong tinh vao luot da dung.
      countsTowardLimit: boolean;
    };

export interface ClarifyDeps {
  aiProvider: IAiProvider;
  aiAvailability: AiAvailabilityService;
}

// REDIRECT-1: dung chung cho cau mau keo lai (off-topic-redirect.ts).
export const quoteQuestion = (text: string) => {
  // Bo dau cham cuoi de khong thanh `.".` trong cau mau.
  const t = text.replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
  return t.length > QUOTE_MAX ? `${t.slice(0, QUOTE_MAX - 1).trimEnd()}…` : t;
};

// Cau mau 0 token (khong bao gio chua noi dung ngoai cau hoi da co).
export function clarificationTemplate(outcome: ClarificationOutcome, content: { en: string; vi: string }): Line {
  switch (outcome) {
    case 'DECLINED':
      return {
        vi: 'Phần đó là điều mình muốn nghe từ chính bạn nên mình không gợi ý đáp án được. Bạn cứ trả lời theo hiểu biết của mình; chỗ nào chưa chắc thì nói rõ giả định bạn đặt ra là được.',
        en: "That part is exactly what I'd like to hear from you, so I can't hint at the answer. Just answer with your own understanding; where you're unsure, state the assumptions you're making.",
      };
    case 'LIMIT':
      return {
        vi: 'Mình đã làm rõ câu hỏi rồi, giờ bạn thử trả lời theo cách hiểu của mình nhé. Nếu cần, hãy nêu giả định bạn đặt ra rồi trả lời tiếp.',
        en: "I've clarified the question already, so please give it a try with your own understanding. If needed, state your assumptions and go ahead.",
      };
    case 'CLARIFIED':
    default:
      return {
        vi: `Mình nhắc lại câu hỏi nhé: "${quoteQuestion(content.vi)}". Bạn cứ trả lời theo cách hiểu của mình; chỗ nào chưa rõ thì nêu giả định bạn đặt ra rồi trả lời tiếp.`,
        en: `Let me repeat the question: "${quoteQuestion(content.en)}". Answer it the way you understand it; if something is unclear, state your assumption and continue.`,
      };
  }
}

const folded = (text: string) => ` ${normalize(text).replace(/\.+(?=\s|$)/g, '')} `;

// Mo dau / cum xac nhan dung-sai y cua ung vien (AI khong duoc xac nhan).
const CONFIRMATION = /^\s*(đúng|chính xác|chuẩn|yes|correct|exactly|right)\b|bạn nói đúng|đúng rồi|đúng vậy|bạn đúng|you are right|you're right|that is correct|that's correct|that's right/iu;

// Hau kiem 0 token: loi lam ro co lam lo dap an khong.
export function replyLeaks(reply: Line, question: ClarifyQuestion): boolean {
  if (CONFIRMATION.test(reply.vi) || CONFIRMATION.test(reply.en)) return true;
  const questionTexts = [question.content.en, question.content.vi, ...(question.parentText ?? [])].filter(
    (t): t is string => typeof t === 'string'
  );
  const questionFolded = folded(questionTexts.join(' '));
  const replyFolded = folded(`${reply.en} \n ${reply.vi}`);
  for (const kp of question.expectedKeyPoints) {
    for (const alias of kp.aliases ?? []) {
      const a = normalize(alias);
      if (a.length < 3) continue;
      // Alias da co trong cau hoi: nhac lai khong lam lo gi them.
      if (questionFolded.includes(` ${a} `)) continue;
      if (replyFolded.includes(` ${a} `)) return true;
    }
  }
  // Cung quy tac so khop voi cham do phu: loi lam ro "trung" mot y chinh nhu mot cau tra loi.
  const report = keyPointReport({
    answer: `${reply.en}\n${reply.vi}`,
    expectedKeyPoints: question.expectedKeyPoints,
    questionText: questionTexts,
  });
  return report.some((item) => item.covered);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_CLARIFY_TIMEOUT')), ms);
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

export async function respondToClarification(deps: ClarifyDeps, request: ClarifyRequest): Promise<ClarifyResult> {
  const cls: MessageClassification = classifyMessage(request.message, request.intent);
  if (cls.kind === 'ANSWER') return { handled: false, usage: null };

  const { question } = request;
  // REDIRECT-1: lan keo lai (cau tra loi lac de) khong phai lan hoi lai: khong tinh luot, khong gui AI lam bo canh.
  const history = (question.clarifications ?? []).filter((c) => c.outcome !== 'REDIRECTED');
  if (history.length >= CLARIFICATION_HARD_CAP) {
    if (cls.trigger === 'AUTO') return { handled: false, usage: null };
    throw new AppError('Bạn đã hỏi lại câu này nhiều lần, hãy trả lời theo cách hiểu của mình', 429, 'CLARIFICATION_LIMIT');
  }

  const entry = (outcome: ClarificationOutcome, reply: Line, source: 'AI' | 'TEMPLATE'): IInterviewQuestionClarification => ({
    ask: request.message.slice(0, 1000),
    reply: { en: reply.en.slice(0, 800), vi: reply.vi.slice(0, 800) },
    outcome,
    source,
    trigger: cls.trigger,
    inputMode: request.inputMode,
    at: request.now,
  });
  const template = (outcome: ClarificationOutcome): ClarifyResult => ({
    handled: true,
    entry: entry(outcome, clarificationTemplate(outcome, question.content), 'TEMPLATE'),
    usage: null,
    countsTowardLimit: outcome !== 'LIMIT',
  });

  const usedForQuestion = history.filter((c) => c.outcome !== 'LIMIT').length;
  if (usedForQuestion >= MAX_CLARIFICATIONS_PER_QUESTION || request.sessionClarificationsUsed >= MAX_CLARIFICATIONS_PER_SESSION) {
    return cls.strength === 'WEAK' ? { handled: false, usage: null } : template('LIMIT');
  }
  if (cls.kind === 'ANSWER_SEEKING') return template('DECLINED');

  const canUseAi = !!deps.aiProvider.extractDocument && (await deps.aiAvailability.isAvailable(CLARIFY_OPERATION));
  if (canUseAi) {
    try {
      const language = request.language;
      const result = await withTimeout(
        clarifyQuestionSafely(deps.aiProvider, {
          question: language === 'EN' ? question.content.en : question.content.vi,
          message: request.message,
          previous: history.map((c) => ({ ask: c.ask, reply: language === 'EN' ? c.reply.en : c.reply.vi })),
          contextLabel: (language === 'EN' ? question.contextLabel?.en : question.contextLabel?.vi) ?? null,
          phase: question.phase ?? null,
          language,
        }),
        CLARIFY_TIMEOUT_MS
      );
      await deps.aiAvailability.recordSuccess(CLARIFY_OPERATION);
      const usage = result.audit;
      const { type, reply } = result.data;
      if (type === 'ANSWER') {
        if (cls.trigger === 'AUTO') return { handled: false, usage };
        return { ...(template('CLARIFIED') as Extract<ClarifyResult, { handled: true }>), usage };
      }
      const outcome: ClarificationOutcome = type === 'SEEKS_ANSWER' ? 'DECLINED' : 'CLARIFIED';
      if (replyLeaks(reply, question)) {
        return { ...(template(outcome) as Extract<ClarifyResult, { handled: true }>), usage };
      }
      return { handled: true, entry: entry(outcome, reply, 'AI'), usage, countsTowardLimit: true };
    } catch {
      await deps.aiAvailability.recordFailure(CLARIFY_OPERATION).catch(() => undefined);
    }
  }
  // Khong co AI / AI loi / qua gio: tra cau mau nhac lai cau hoi, KE CA cau yeu. Test tay 14/12: truoc day cau yeu bi
  // coi la cau tra loi -> mat luot cua ung vien. Nham theo huong nay thi khong mat gi: client co nut "Gui lai nhu cau
  // tra loi" (trigger AUTO).
  return template('CLARIFIED');
}
