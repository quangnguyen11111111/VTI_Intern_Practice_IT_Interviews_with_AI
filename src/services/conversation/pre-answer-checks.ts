// Tác dụng: các bước chạy TRƯỚC khi coi tin nhắn là câu trả lời (`runPreAnswerChecks`): hỏi lại (CLARIFY-1), lạc đề
//   (REDIRECT-1) → trả lời ngay, giữ nguyên câu đang hỏi; câu kết (CLOSE-1) → trả lời câu hỏi của ứng viên + chào kết.
//   Gọi AI NGOÀI transaction; ghi log mã lý do khi AI lỗi.
/*
 * ĐỌC THEO LUỒNG: được gọi từ ConversationService.answerTurn (sau bước 2 "kiểm tra trạng thái").
 * Kết quả `CLARIFY` → answerTurn ghi bằng turn-store.recordClarification và trả action CLARIFY.
 * Kết quả `ANSWER` → answerTurn đi tiếp bước 3 (TurnPlanner.planNext), mang theo token AI đã dùng và lời chào kết (nếu có).
 * → Đọc tiếp: clarification-responder.ts, off-topic-redirect.ts, closing-responder.ts. Mục 3.8 trong tài liệu.
 */
import { AiUsageMetadata, IAiProvider } from '../../domain/interview/types';
import { ConversationState } from '../../domain/interview/conversation';
import type { IInterviewQuestionClarification } from '../../models/interview-question.model';
import { logger } from '../../infrastructure/logging/logger';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { INTERVIEW_RELEVANCE_PROMPT_VERSION } from '../ai/interview-relevance-prompt';
import { INTERVIEW_CLOSING_PROMPT_VERSION } from '../ai/interview-closing-prompt';
import { assessAnswer } from './AnswerAssessor';
import { respondToClarification } from './clarification-responder';
import { checkOffTopic } from './off-topic-redirect';
import { ClosingResult, respondToClosing } from './closing-responder';
import { loadClosingFacts } from './closing-facts';
import { keyPointsOf, parentTextOf, probeFailureReason, sumUsage } from './turn-helpers';
import { TurnInput } from './turn-types';

export interface PreAnswerDeps {
  aiProvider: IAiProvider;
  aiAvailability: AiAvailabilityService;
}

export interface PreAnswerInput {
  session: any;
  conversation: ConversationState;
  questions: any[];
  current: any;
  answerText: string;
  skipped: boolean;
  input: TurnInput;
}

export type PreAnswerResult =
  // Hoi lai / lac de: ghi mot lan "lam ro" vao cau dang hoi, khong tinh la tra loi.
  | { kind: 'CLARIFY'; entry: IInterviewQuestionClarification; countsTowardLimit: boolean; usage: AiUsageMetadata | null }
  // La cau tra loi: di tiep. extraUsage = token AI da dung o cac buoc kiem; closing = loi cuoi o luot cau ket.
  | { kind: 'ANSWER'; extraUsage: AiUsageMetadata | null; closing: ClosingResult | null };

export async function runPreAnswerChecks(deps: PreAnswerDeps, p: PreAnswerInput): Promise<PreAnswerResult> {
  const { session, conversation, questions, current, answerText, skipped, input } = p;
  const language = session.setupData?.language === 'EN' ? 'EN' : 'VI';

  // CLARIFY-1: ứng viên hỏi lại về câu hỏi (không phải trả lời) → người phỏng vấn làm rõ, câu hiện tại giữ nguyên.
  // Câu kết (CLOSING) là lúc ứng viên hỏi nhà tuyển dụng nên không xét.
  let extraUsage: AiUsageMetadata | null = null;
  if (!skipped && (current.kind ?? 'MAIN') !== 'CLOSING') {
    const clarified = await respondToClarification(deps, {
      message: answerText,
      intent: input.intent ?? 'AUTO',
      inputMode: input.inputMode ?? 'TEXT',
      question: {
        content: current.content,
        expectedKeyPoints: keyPointsOf(current),
        phase: current.phase ?? null,
        contextLabel: current.provenance?.contextLabel ?? null,
        parentText: current.kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [],
        clarifications: current.clarifications ?? [],
      },
      sessionClarificationsUsed: conversation.clarificationsUsed ?? 0,
      language,
      now: new Date(),
    });
    if (clarified.handled) {
      return { kind: 'CLARIFY', entry: clarified.entry, countsTowardLimit: clarified.countsTowardLimit, usage: clarified.usage };
    }
    // AI xac nhan day la cau tra loi: token da dung van cong vao phien.
    extraUsage = clarified.usage;

    // REDIRECT-1: cau tra loi lac de -> keo lai ve cau hoi (cau hien tai giu nguyen, khong luu lam cau tra loi).
    const keyPoints = keyPointsOf(current);
    const quick = assessAnswer({
      answer: answerText,
      expectedKeyPoints: keyPoints,
      questionText: [current.content?.en, current.content?.vi, ...(current.kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [])],
      phase: current.phase ?? null,
      questionType: current.type ?? null,
    });
    const parent = current.kind === 'FOLLOW_UP' ? questions.find((q) => String(q._id) === String(current.parentQuestionId)) : null;
    const redirectStartedAt = Date.now();
    const redirect = await checkOffTopic(deps, {
      answer: answerText,
      intent: input.intent ?? 'AUTO',
      inputMode: input.inputMode ?? 'TEXT',
      question: {
        kind: current.kind ?? 'MAIN',
        phase: current.phase ?? null,
        content: current.content,
        mainContent: parent?.content ?? null,
        hasKeyPoints: keyPoints.length > 0,
        clarifications: current.clarifications ?? [],
      },
      assessment: quick,
      keyPointCount: keyPoints.length,
      sessionRedirectsUsed: questions.reduce(
        (n, q) => n + (q.clarifications ?? []).filter((c: any) => c.outcome === 'REDIRECTED').length,
        0
      ),
      language,
      now: new Date(),
    });
    extraUsage = sumUsage(extraUsage, redirect.usage);
    if (!redirect.redirect && redirect.failure !== undefined) {
      logger.warn('ai.redirect_check_failed', {
        reasonCode: probeFailureReason(redirect.failure),
        durationMs: redirect.durationMs ?? Date.now() - redirectStartedAt,
        resourceType: 'interview',
        resourceId: String(session._id),
        promptVersion: INTERVIEW_RELEVANCE_PROMPT_VERSION,
      });
    }
    if (redirect.redirect) {
      return { kind: 'CLARIFY', entry: redirect.entry, countsTowardLimit: false, usage: extraUsage };
    }
  }

  // CLOSE-1: câu kết → trả lời câu hỏi của ứng viên (nếu có) + chào kết. Gọi AI NGOÀI transaction như probe.
  let closing: ClosingResult | null = null;
  if ((current.kind ?? 'MAIN') === 'CLOSING') {
    closing = await respondToClosing(deps, {
      message: answerText,
      skipped,
      facts: skipped ? {} : await loadClosingFacts(session),
      language,
    });
    extraUsage = sumUsage(extraUsage, closing.usage);
    if (closing.failure !== undefined || closing.rejected) {
      logger.warn('ai.closing_reply_failed', {
        reasonCode: closing.rejected ? 'UNGROUNDED_REPLY' : probeFailureReason(closing.failure),
        durationMs: closing.durationMs ?? 0,
        resourceType: 'interview',
        resourceId: String(session._id),
        promptVersion: INTERVIEW_CLOSING_PROMPT_VERSION,
      });
    }
  }
  return { kind: 'ANSWER', extraUsage, closing };
}
