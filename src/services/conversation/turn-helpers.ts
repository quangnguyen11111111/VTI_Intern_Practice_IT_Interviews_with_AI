// Tác dụng: hàm thuần dùng trong một lượt hội thoại: đổi document câu hỏi sang `InterviewQuestionEntity`, lấy ý chính
//   cho AnswerAssessor, nội dung câu chính của câu nối tiếp, cộng token, mã lý do AI lỗi, giới hạn thời gian.
import { AiUsageMetadata } from '../../domain/interview/types';
import { InterviewQuestionEntity, toClarificationViews } from '../../repositories/interfaces/IInterviewRepository';
import { classifyProviderError } from '../ai/provider-errors';

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const clampDifficulty = (value: number) => clamp(Math.round(value), 1, 5);

// H1: noi dung cau chinh cua mot cau noi tiep (en, vi), de AnswerAssessor khong tinh tu ma nguoi hoi da noi ra.
export function parentTextOf(questions: any[], followUp: any): Array<string | undefined> {
  const parent = questions.find((q) => String(q._id) === String(followUp.parentQuestionId));
  return parent ? [parent.content?.en, parent.content?.vi] : [];
}

// Y chinh mong doi cua cau hoi, dang AnswerAssessor / clarification-responder can.
export function keyPointsOf(question: any) {
  return (question.expectedKeyPoints ?? []).map((kp: any) => ({
    label: kp.label,
    weight: kp.weight,
    aliases: kp.aliases ?? [],
    misconceptions: kp.misconceptions ?? [],
  }));
}

// PROBE-1: ma ly do AI probe that bai (chi ma co dinh, khong lay message cua provider).
// REDIRECT-1: dung chung cho kiem tra lac de (AI_RELEVANCE_TIMEOUT).
export function probeFailureReason(error: unknown): string {
  if (error instanceof Error && /^AI_[A-Z_]+_TIMEOUT$/.test(error.message)) return 'AI_TIMEOUT';
  return classifyProviderError(error).safeCode;
}

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_PROBE_TIMEOUT')), ms);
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

export function toQuestionEntity(doc: any): InterviewQuestionEntity {
  return {
    id: doc._id.toString(),
    sessionId: doc.sessionId.toString(),
    order: doc.order,
    difficulty: doc.difficulty,
    content: doc.content,
    candidateAnswer: doc.candidateAnswer ?? null,
    answerVersion: doc.answerVersion ?? 0,
    feedback: doc.feedback ?? null,
    score: doc.score ?? null,
    phase: doc.phase ?? null,
    contextLabel: doc.provenance?.contextLabel ?? null,
    source: doc.provenance?.source ?? null,
    requirementId: doc.provenance?.requirementId ?? null,
    kind: doc.kind ?? null,
    parentQuestionId: doc.parentQuestionId ? doc.parentQuestionId.toString() : null,
    interviewerLead: doc.interviewerLead ?? null,
    askedAt: doc.askedAt ?? null,
    answeredAt: doc.answeredAt ?? null,
    clarifications: toClarificationViews(doc.clarifications),
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

// Cong token cua AI probe va AI lam ro (CLARIFY-1: AI xac nhan la cau tra loi thi luot van tinh token da dung).
export function sumUsage(a: AiUsageMetadata | null, b: AiUsageMetadata | null): AiUsageMetadata | null {
  if (!a) return b;
  if (!b) return a;
  return {
    promptTokenCount: a.promptTokenCount + b.promptTokenCount,
    candidatesTokenCount: a.candidatesTokenCount + b.candidatesTokenCount,
    totalTokenCount: a.totalTokenCount + b.totalTokenCount,
  };
}
