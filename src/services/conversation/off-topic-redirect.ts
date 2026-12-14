// Tác dụng: Kéo ứng viên về đúng câu hỏi khi câu trả lời lạc đề (REDIRECT-1): lọc 0 token, AI xác nhận lạc đề,
//   rồi người phỏng vấn nhắc lại câu hỏi bằng câu mẫu; câu hỏi giữ nguyên, mỗi câu tối đa một lần.
/*
 * ĐỌC THEO LUỒNG (REDIRECT-1, 14/12/2026)
 * ← Được gọi từ: ConversationService.answerTurn, SAU bước hỏi lại (CLARIFY-1), TRƯỚC planNext.
 * 1. offTopicCandidate (0 token): chỉ xét khi
 *      - câu MAIN / FOLLOW_UP, không phải câu mở đầu (giới thiệu bản thân: gần như câu nào cũng đúng chủ đề),
 *      - ứng viên không bấm "gửi như câu trả lời" (intent ANSWER), câu này chưa bị kéo lại, phiên chưa hết lượt,
 *      - câu trả lời ≥ MIN_WORDS từ, không phải kiểu "không biết", không trúng ý chính nào (kể cả nói sai một ý:
 *        nói sai vẫn là đúng chủ đề).
 * 2. AI (interview-relevance-prompt.ts, circuit `AI_RELEVANCE`, ≤ RELEVANCE_TIMEOUT_MS, không suy nghĩ): chỉ
 *    OFF_TOPIC mới kéo lại; ON_TOPIC / PARTIAL / AI lỗi / quá giờ / AI tắt → lượt đi tiếp như cũ (KHÔNG kéo lại
 *    khi không chắc: kéo lại nhầm khó chịu hơn bỏ sót).
 * 3. Câu mẫu redirectLine trích lại câu hỏi (0 token, không chứa gì ngoài câu hỏi đã có), lưu vào
 *    InterviewQuestion.clarifications với outcome REDIRECTED (ask = câu trả lời lạc đề). Không tính vào lượt hỏi lại.
 */
import { AiUsageMetadata, IAiProvider } from '../../domain/interview/types';
import { MAX_REDIRECTS_PER_QUESTION, MAX_REDIRECTS_PER_SESSION } from '../../domain/interview/constants';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { judgeRelevanceSafely } from '../ai/interview-relevance-prompt';
import { AnswerAssessment } from './AnswerAssessor';
import { quoteQuestion } from './clarification-responder';
import { Line } from './interviewer-lines';
import type { IInterviewQuestionClarification } from '../../models/interview-question.model';

export const RELEVANCE_OPERATION = 'AI_RELEVANCE';
// Cung muc cho voi AI probe / AI lam ro (PROBE-1): Vertex do 14/12 trung vi 8-12 s.
export const RELEVANCE_TIMEOUT_MS = 12000;
// Cau ngan khong du de noi la "lac de" (co the chi la mo dau / chua noi het y).
export const MIN_WORDS = 25;

export interface RedirectQuestion {
  kind: 'MAIN' | 'FOLLOW_UP' | 'CLOSING';
  phase?: string | null;
  content: { en: string; vi: string };
  // Cau noi tiep: noi dung cau chinh.
  mainContent?: { en?: string | null; vi?: string | null } | null;
  hasKeyPoints: boolean;
  clarifications: Array<Pick<IInterviewQuestionClarification, 'outcome'>>;
}

export interface RedirectRequest {
  answer: string;
  intent: 'AUTO' | 'ANSWER' | 'CLARIFY';
  inputMode: 'TEXT' | 'VOICE' | 'MIXED';
  question: RedirectQuestion;
  assessment: Pick<AnswerAssessment, 'wordCount' | 'dontKnow' | 'missingKeyPoints' | 'misconceptionKeyPoints'>;
  keyPointCount: number;
  sessionRedirectsUsed: number;
  language: 'VI' | 'EN';
  now: Date;
}

export type RedirectResult =
  | { redirect: false; usage: AiUsageMetadata | null; failure?: unknown; durationMs?: number }
  | { redirect: true; entry: IInterviewQuestionClarification; usage: AiUsageMetadata | null };

export interface RedirectDeps {
  aiProvider: IAiProvider;
  aiAvailability: AiAvailabilityService;
}

export function redirectLine(content: { en: string; vi: string }): Line {
  return {
    vi: `Mình nghĩ phần bạn vừa nói đang đi sang một hướng khác so với câu hỏi. Câu mình hỏi là: "${quoteQuestion(content.vi)}". Bạn thử trả lời lại đúng ý đó nhé.`,
    en: `I think that went in a different direction from my question. What I asked was: "${quoteQuestion(content.en)}". Could you try answering that point?`,
  };
}

// Buoc 1: loc 0 token. true = dang de hoi AI.
export function offTopicCandidate(request: RedirectRequest): boolean {
  const { question, assessment } = request;
  if (request.intent === 'ANSWER') return false;
  if (question.kind !== 'MAIN' && question.kind !== 'FOLLOW_UP') return false;
  if (question.kind === 'MAIN' && question.phase === 'OPENING') return false;
  const redirectedHere = question.clarifications.filter((c) => c.outcome === 'REDIRECTED').length;
  if (redirectedHere >= MAX_REDIRECTS_PER_QUESTION) return false;
  if (request.sessionRedirectsUsed >= MAX_REDIRECTS_PER_SESSION) return false;
  if (assessment.wordCount < MIN_WORDS || assessment.dontKnow) return false;
  if (question.hasKeyPoints) {
    const hitAny = assessment.missingKeyPoints.length < request.keyPointCount;
    const saidSomethingWrong = assessment.misconceptionKeyPoints.length > 0;
    if (hitAny || saidSomethingWrong) return false;
  }
  return true;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_RELEVANCE_TIMEOUT')), ms);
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

export async function checkOffTopic(deps: RedirectDeps, request: RedirectRequest): Promise<RedirectResult> {
  if (!offTopicCandidate(request)) return { redirect: false, usage: null };
  if (!deps.aiProvider.extractDocument || !(await deps.aiAvailability.isAvailable(RELEVANCE_OPERATION))) {
    return { redirect: false, usage: null };
  }
  const { question, language } = request;
  const pick = (c: { en?: string | null; vi?: string | null } | null | undefined) => (language === 'EN' ? c?.en : c?.vi) ?? null;
  const startedAt = Date.now();
  try {
    const result = await withTimeout(
      judgeRelevanceSafely(deps.aiProvider, {
        question: pick(question.content) ?? question.content.vi,
        answer: request.answer,
        mainQuestion: question.kind === 'FOLLOW_UP' ? pick(question.mainContent) : null,
        language,
      }),
      RELEVANCE_TIMEOUT_MS
    );
    await deps.aiAvailability.recordSuccess(RELEVANCE_OPERATION);
    if (result.data.verdict !== 'OFF_TOPIC') return { redirect: false, usage: result.audit };
    const line = redirectLine(question.content);
    return {
      redirect: true,
      usage: result.audit,
      entry: {
        ask: request.answer.slice(0, 5000),
        reply: { en: line.en.slice(0, 800), vi: line.vi.slice(0, 800) },
        outcome: 'REDIRECTED',
        source: 'TEMPLATE',
        trigger: 'AUTO',
        inputMode: request.inputMode,
        at: request.now,
      },
    };
  } catch (error) {
    await deps.aiAvailability.recordFailure(RELEVANCE_OPERATION).catch(() => undefined);
    return { redirect: false, usage: null, failure: error, durationMs: Date.now() - startedAt };
  }
}
