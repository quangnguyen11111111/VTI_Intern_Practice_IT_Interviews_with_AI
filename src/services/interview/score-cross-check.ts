// Tác dụng: Kiểm chéo điểm AI của từng câu với độ phủ ý chính 0 token (SCORE-1, ADR 006): hai nguồn độc lập
//   lệch mạnh thì gắn cờ "cần xem lại". Cờ KHÔNG đổi điểm, chỉ báo hiệu.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: repositories/interview.repository.ts `findById` (phiên COMPLETED, tính lại khi đọc, giống
 *   keyPointReview), InterviewOperationProcessor (log `evaluation.score_check` đếm cờ lúc chấm xong, chỉ số
 *   lượng) và scripts/scoring-eval.ts (đo cờ trên bộ đánh giá chấm điểm).
 * → Gọi tới: conversation/AnswerAssessor.keyPointReport (ý chính đã nêu / nói sai, cùng quy tắc với điều phối lượt).
 * Quy tắc:
 *   tỉLệÝChính = Σ trọng số ý chính đã nêu / Σ trọng số ý chính
 *   AI_HIGH_NO_KEY_POINTS : điểm AI ≥ 7 mà không nêu ý chính nào (tỉ lệ = 0)
 *   AI_LOW_ALL_KEY_POINTS : điểm AI ≤ 3 mà nêu ≥ 80% ý chính và không có dấu hiệu nói sai
 *   Không kiểm: câu không có ý chính, câu kết, câu giai đoạn cá nhân (mở đầu / dự án CV), câu bỏ trống.
 * Vì sao chỉ là cờ: bộ so khớp 0 token chỉ biết câu trả lời CÓ NHẮC ý chính, không biết đúng sai và bỏ sót
 *   cách diễn đạt khác (F-01). Hai nguồn bất đồng nghĩa là "một trong hai có thể sai", không nói được bên nào.
 */
import { keyPointReport } from '../conversation/AnswerAssessor';
import { ScoreCheckFlag } from '../../domain/interview/types';

export type { ScoreCheckFlag };

export interface ScoreCheck {
  keyPointShare: number;
  misconceptions: number;
  flag: ScoreCheckFlag | null;
}

export interface ScoreCheckInput {
  aiScore: number | null | undefined;
  answer: string | null | undefined;
  expectedKeyPoints: { label: { en: string; vi: string }; weight: number; aliases?: string[]; misconceptions?: string[] }[];
  questionText?: Array<string | null | undefined>;
  phase?: string | null;
  kind?: string | null;
}

export const HIGH_SCORE_FLAG = 7;
export const LOW_SCORE_FLAG = 3;
export const FULL_KEY_POINT_SHARE = 0.8;
const SKIPPED_PHASES = new Set(['OPENING', 'CV_DEEP_DIVE']);

const round2 = (value: number) => Math.round(value * 100) / 100;

export function crossCheckScore(input: ScoreCheckInput): ScoreCheck | null {
  if (typeof input.aiScore !== 'number' || !Number.isFinite(input.aiScore)) return null;
  if (input.kind === 'CLOSING' || SKIPPED_PHASES.has(input.phase ?? '')) return null;
  if (!(input.answer ?? '').trim()) return null;
  const keyPoints = input.expectedKeyPoints
    .filter((kp) => kp.weight > 0)
    .map((kp) => ({ label: kp.label, weight: kp.weight, aliases: kp.aliases ?? [], misconceptions: kp.misconceptions ?? [] }));
  const totalWeight = keyPoints.reduce((sum, kp) => sum + kp.weight, 0);
  if (keyPoints.length === 0 || totalWeight <= 0) return null;

  // keyPointReport giu dung thu tu cac y chinh co trong so > 0 nhu mang dau vao.
  const report = keyPointReport({ answer: input.answer, expectedKeyPoints: keyPoints, questionText: input.questionText });
  const covered = report.reduce((sum, item, index) => sum + (item.covered ? keyPoints[index].weight : 0), 0);
  const keyPointShare = round2(covered / totalWeight);
  const misconceptions = report.filter((item) => item.misconception).length;

  let flag: ScoreCheckFlag | null = null;
  if (input.aiScore >= HIGH_SCORE_FLAG && keyPointShare === 0) flag = 'AI_HIGH_NO_KEY_POINTS';
  else if (input.aiScore <= LOW_SCORE_FLAG && keyPointShare >= FULL_KEY_POINT_SHARE && misconceptions === 0) {
    flag = 'AI_LOW_ALL_KEY_POINTS';
  }
  return { keyPointShare, misconceptions, flag };
}

// Dem co cua ca buoi luc cham xong (InterviewOperationProcessor ghi log, chi so luong). Nhan doc cau hoi tu DB.
export function summarizeScoreChecks(
  questions: any[],
  answers: { questionId: string; candidateAnswer: string }[],
  evaluations: { questionId: string; score: number }[]
): { checked: number; aiHigh: number; aiLow: number } {
  const answerById = new Map(answers.map((a) => [a.questionId, a.candidateAnswer]));
  const scoreById = new Map(evaluations.map((e) => [e.questionId, e.score]));
  const summary = { checked: 0, aiHigh: 0, aiLow: 0 };
  for (const question of questions) {
    const id = String(question._id);
    const check = crossCheckScore({
      aiScore: scoreById.get(id),
      answer: answerById.get(id),
      expectedKeyPoints: (question.expectedKeyPoints ?? []).map((kp: any) => ({
        label: { en: kp.label?.en ?? '', vi: kp.label?.vi ?? kp.label?.en ?? '' },
        weight: typeof kp.weight === 'number' ? kp.weight : 1,
        aliases: kp.aliases ?? [],
        misconceptions: kp.misconceptions ?? [],
      })),
      questionText: [question.content?.en, question.content?.vi],
      phase: question.phase ?? null,
      kind: question.kind ?? null,
    });
    if (!check) continue;
    summary.checked += 1;
    if (check.flag === 'AI_HIGH_NO_KEY_POINTS') summary.aiHigh += 1;
    if (check.flag === 'AI_LOW_ALL_KEY_POINTS') summary.aiLow += 1;
  }
  return summary;
}
