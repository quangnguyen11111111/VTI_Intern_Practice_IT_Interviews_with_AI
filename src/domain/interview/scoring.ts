// Tác dụng: Công thức điểm tổng của buổi phỏng vấn (nguồn DUY NHẤT): trung bình điểm từng câu có
//   trọng số theo giai đoạn, và kiểm tra 4 chiều kỹ năng AI cho có khớp với điểm tổng không.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: services/ai/output-validation.ts `validateEvaluationResult` (luồng Outbox, điểm lưu DB)
 *   và services/ai/prompt-security.ts `validateEvaluation` (provider + luồng cũ, không có phase → trọng số 1).
 * Công thức:
 *   điểmTổng = Σ(điểmCâu × trọngSố) / Σ(trọngSố), làm tròn 1 chữ số thập phân.
 *   trọngSố: câu hỏi nối tiếp (kind FOLLOW_UP) = 0,5; còn lại theo phase (bảng PHASE_SCORE_WEIGHTS);
 *   câu không có phase (phiên thủ công / phiên cũ) = 1.
 * 4 chiều (TECHNICAL_ACCURACY…): chỉ để hiển thị. Điểm gộp 4 chiều theo RUBRIC_WEIGHTS không được lệch
 *   điểm tổng quá DIMENSION_TOLERANCE, nếu lệch thì coi output AI là mâu thuẫn (xem checkDimensionConsistency).
 * Vì sao (vấn đề H2, báo cáo đánh giá 25/11/2026): trước đây provider tính điểm tổng = trung bình câu,
 *   còn processor ghi đè = tổng trọng số 4 chiều do AI tự cho; hai con số có thể vênh nhau (5 câu đều 3/10
 *   nhưng điểm tổng 7/10).
 */

export const PHASE_SCORE_WEIGHTS: Readonly<Record<string, number>> = Object.freeze({
  OPENING: 0.5, // cau mo dau, lam quen: anh huong it nhat
  CV_DEEP_DIVE: 1,
  JD_TECHNICAL: 1.5, // trong tam: dung yeu cau ky thuat cua JD
  SCENARIO: 1.5, // tinh huong kho nhat cua buoi
});
export const FOLLOW_UP_SCORE_WEIGHT = 0.5;
export const DEFAULT_SCORE_WEIGHT = 1;

// Trong so cua 4 chieu khi gop lai de doi chieu voi diem tong (khong con dung de tinh diem tong).
export const RUBRIC_WEIGHTS = Object.freeze({
  TECHNICAL_ACCURACY: 0.35,
  PROBLEM_SOLVING: 0.3,
  COMMUNICATION: 0.15,
  PRACTICAL_APPLICATION: 0.2,
});
export type RubricDimensionName = keyof typeof RUBRIC_WEIGHTS;

// Lech toi da (thang 0-10) giua diem gop 4 chieu va diem tong.
export const DIMENSION_TOLERANCE = 1.5;

export interface ScoredQuestion {
  score: number;
  phase?: string | null;
  kind?: string | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function scoreWeightOf(question: Pick<ScoredQuestion, 'phase' | 'kind'>): number {
  if (question.kind === 'FOLLOW_UP') return FOLLOW_UP_SCORE_WEIGHT;
  if (question.phase && PHASE_SCORE_WEIGHTS[question.phase] !== undefined) return PHASE_SCORE_WEIGHTS[question.phase];
  return DEFAULT_SCORE_WEIGHT;
}

export function computeOverallScore(questions: ScoredQuestion[]): number {
  // P6-12 (ADR 006): cong theo thu tu co dinh (trong so, roi diem) de ket qua khong phu thuoc thu tu cau. Cong so thuc
  // theo thu tu khac nhau co the lech o chu so cuoi va lam tron 0,05 lech 0,1 diem.
  const terms = questions
    .map((q) => ({ weight: scoreWeightOf(q), score: q.score }))
    .sort((a, b) => a.weight - b.weight || a.score - b.score);
  const totalWeight = terms.reduce((sum, t) => sum + t.weight, 0);
  if (totalWeight === 0) return 0;
  const weighted = terms.reduce((sum, t) => sum + t.score * t.weight, 0);
  return round1(weighted / totalWeight);
}

export function dimensionComposite(dimensions: { name: RubricDimensionName; score: number }[]): number {
  return round1(dimensions.reduce((sum, d) => sum + d.score * RUBRIC_WEIGHTS[d.name], 0));
}

// true neu 4 chieu khop voi diem tong (lech <= DIMENSION_TOLERANCE).
export function dimensionsConsistent(
  dimensions: { name: RubricDimensionName; score: number }[],
  overallScore: number
): boolean {
  return Math.abs(dimensionComposite(dimensions) - overallScore) <= DIMENSION_TOLERANCE;
}
