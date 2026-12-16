// Tác dụng: Thực nghiệm P6-B: 5 chỉ số so sánh chiến lược chọn câu hỏi, tính trên các buổi của MỘT ứng viên mô phỏng:
//   độ phủ kỹ năng, tỉ lệ lặp câu, độ khớp độ khó, phát hiện lỗ hổng, sai số ước lượng năng lực.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục "Thực nghiệm chọn câu hỏi")
 * ← Được gọi từ: harness.ts.
 * Công thức (một ứng viên, S buổi liên tiếp, kho của vị trí có tập kỹ năng K):
 *   skillCoverage   = |kỹ năng đã được hỏi qua S buổi| / |K|                                (cao hơn = tốt)
 *   repetitionRate  = số câu ở buổi 2..S đã hỏi ở buổi trước / số câu ở buổi 2..S            (thấp hơn = tốt)
 *   difficultyFit   = TB |b(độ khó câu) − θ[câu]| trên mọi câu đã hỏi                         (thấp hơn = tốt)
 *   gapDetection    = |lỗ hổng (θ < 0,4) đã được hỏi VÀ có lần điểm < 5| / |lỗ hổng|          (cao hơn = tốt)
 *                     ứng viên không có lỗ hổng → không tính
 *   estimationError = TB trên K của |θ̂ − θ|; θ̂[kỹ năng] = TB các lần ước lượng
 *                     b(d) + logit(kẹp(điểm/10; 0,05; 0,95)) / 8 (nghịch đảo hàm sinh điểm);
 *                     kỹ năng chưa hỏi lấy θ̂ = 0,5 (không biết gì)                            (thấp hơn = tốt)
 */
import { difficultyB, GAP_THRESHOLD, SCORE_SLOPE, SimCandidate, thetaOf } from './simulated-candidates';
import { AskedQuestion } from './strategies';

export const METRICS = ['skillCoverage', 'repetitionRate', 'difficultyFit', 'gapDetection', 'estimationError'] as const;
export type MetricName = (typeof METRICS)[number];
export const HIGHER_IS_BETTER: Record<MetricName, boolean> = {
  skillCoverage: true,
  repetitionRate: false,
  difficultyFit: false,
  gapDetection: true,
  estimationError: false,
};
export const WEAK_SCORE = 5;
export const PRIOR_THETA = 0.5;

export type CandidateMetrics = Record<MetricName, number | null>;

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export function estimateTheta(score: number, difficulty: number): number {
  const p = Math.min(0.95, Math.max(0.05, score / 10));
  return Math.min(1, Math.max(0, difficultyB(difficulty) + Math.log(p / (1 - p)) / SCORE_SLOPE));
}

export function candidateMetrics(candidate: SimCandidate, roleSkills: string[], asked: AskedQuestion[]): CandidateMetrics {
  const askedSkills = new Set(asked.flatMap((q) => q.skills));
  const skillCoverage = roleSkills.filter((skill) => askedSkills.has(skill)).length / roleSkills.length;

  const later = asked.filter((q) => q.session > 0);
  const repeats = later.filter((q) => asked.some((earlier) => earlier.session < q.session && earlier.code === q.code)).length;
  const repetitionRate = later.length ? repeats / later.length : 0;

  const difficultyFit = asked.length ? mean(asked.map((q) => Math.abs(difficultyB(q.difficulty) - thetaOf(candidate, q.skills)))) : null;

  const gaps = roleSkills.filter((skill) => (candidate.theta.get(skill) ?? 1) < GAP_THRESHOLD);
  const detected = gaps.filter((skill) => asked.some((q) => q.skills.includes(skill) && q.score < WEAK_SCORE)).length;
  const gapDetection = gaps.length ? detected / gaps.length : null;

  const estimates = new Map<string, number[]>();
  for (const q of asked) {
    const value = estimateTheta(q.score, q.difficulty);
    for (const skill of q.skills) estimates.set(skill, [...(estimates.get(skill) ?? []), value]);
  }
  const estimationError = mean(
    roleSkills.map((skill) => Math.abs((estimates.has(skill) ? mean(estimates.get(skill)!) : PRIOR_THETA) - (candidate.theta.get(skill) ?? PRIOR_THETA)))
  );

  return { skillCoverage, repetitionRate, difficultyFit, gapDetection, estimationError };
}
