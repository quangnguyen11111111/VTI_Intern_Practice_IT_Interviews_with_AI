// Tác dụng: Kiểm thử công thức điểm tổng (domain/interview/scoring.ts) và quy tắc kiểm tra cuối của
//   validateEvaluationResult (H2, 25/11/2026): trọng số theo giai đoạn, câu bỏ trống = 0, 4 chiều phải khớp.
import { describe, expect, it } from 'vitest';
import {
  computeOverallScore,
  dimensionComposite,
  dimensionsConsistent,
  scoreWeightOf,
} from '../../src/domain/interview/scoring';
import { validateEvaluationResult } from '../../src/services/ai/output-validation';
import { AiInconsistentOutputError, classifyProviderError } from '../../src/services/ai/provider-errors';

const id = (n: number) => n.toString(16).padStart(24, '0');

const dims = (score: number) =>
  (['TECHNICAL_ACCURACY', 'PROBLEM_SOLVING', 'COMMUNICATION', 'PRACTICAL_APPLICATION'] as const).map((name) => ({
    name,
    score,
    reasoning: 'r',
  }));

const evaluation = (scores: number[], dimensionScore: number) => ({
  evaluations: scores.map((score, i) => ({ questionId: id(i + 1), feedback: { en: 'f', vi: 'f' }, score })),
  overallScore: 10, // AI tu dua, phai bi bo qua
  dimensions: dims(dimensionScore),
  learningPath: [],
});

describe('scoreWeightOf / computeOverallScore', () => {
  it('trọng số theo giai đoạn; câu nối tiếp luôn 0,5; không có giai đoạn = 1', () => {
    expect(scoreWeightOf({ phase: 'OPENING' })).toBe(0.5);
    expect(scoreWeightOf({ phase: 'CV_DEEP_DIVE' })).toBe(1);
    expect(scoreWeightOf({ phase: 'JD_TECHNICAL' })).toBe(1.5);
    expect(scoreWeightOf({ phase: 'SCENARIO' })).toBe(1.5);
    expect(scoreWeightOf({ phase: 'JD_TECHNICAL', kind: 'FOLLOW_UP' })).toBe(0.5);
    expect(scoreWeightOf({ phase: null })).toBe(1);
  });

  it('ví dụ tính tay: buổi 5 câu chính + 1 câu nối tiếp', () => {
    // (8×0,5 + 6×1 + 4×1,5 + 6×1,5 + 2×1,5 + 5×0,5) / (0,5+1+1,5+1,5+1,5+0,5) = 30,5 / 6,5 = 4,69 → 4,7
    const overall = computeOverallScore([
      { score: 8, phase: 'OPENING', kind: 'MAIN' },
      { score: 6, phase: 'CV_DEEP_DIVE', kind: 'MAIN' },
      { score: 4, phase: 'JD_TECHNICAL', kind: 'MAIN' },
      { score: 6, phase: 'JD_TECHNICAL', kind: 'MAIN' },
      { score: 2, phase: 'SCENARIO', kind: 'MAIN' },
      { score: 5, phase: 'JD_TECHNICAL', kind: 'FOLLOW_UP' },
    ]);
    expect(overall).toBe(4.7);
  });

  it('phiên cũ không có giai đoạn = trung bình cộng', () => {
    expect(computeOverallScore([{ score: 7 }, { score: 0 }, { score: 7 }, { score: 7 }, { score: 7 }])).toBe(5.6);
  });

  it('danh sách rỗng = 0, không chia cho 0', () => {
    expect(computeOverallScore([])).toBe(0);
  });

  it('P6-12 (ADR 006): tất định — 100 lần trên cùng điểm từng câu cho kết quả giống hệt (so byte), đảo thứ tự câu không đổi', () => {
    const phases = ['OPENING', 'CV_DEEP_DIVE', 'JD_TECHNICAL', 'SCENARIO', null];
    // Sinh 50 bo diem co dinh bang LCG (khong dung Math.random) de lan chay nao cung cung du lieu.
    let seed = 20261215;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const sessions = Array.from({ length: 50 }, () =>
      Array.from({ length: 1 + Math.floor(next() * 8) }, () => ({
        score: Math.round(next() * 100) / 10,
        phase: phases[Math.floor(next() * phases.length)],
        kind: next() < 0.25 ? 'FOLLOW_UP' : 'MAIN',
      }))
    );
    const first = JSON.stringify(sessions.map((s) => computeOverallScore(s)));
    for (let run = 0; run < 100; run += 1) {
      expect(JSON.stringify(sessions.map((s) => computeOverallScore(s.map((q) => ({ ...q })))))).toBe(first);
    }
    for (const session of sessions) {
      expect(computeOverallScore([...session].reverse())).toBe(computeOverallScore(session));
    }
  });
});

describe('dimensionsConsistent', () => {
  it('lệch ≤ 1,5 là khớp, lệch hơn là mâu thuẫn', () => {
    expect(dimensionComposite(dims(7))).toBe(7);
    expect(dimensionsConsistent(dims(7), 5.5)).toBe(true);
    expect(dimensionsConsistent(dims(7), 5.4)).toBe(false);
  });
});

describe('validateEvaluationResult (H2)', () => {
  const refs = [
    { id: id(1), phase: 'OPENING', kind: 'MAIN', answered: true },
    { id: id(2), phase: 'JD_TECHNICAL', kind: 'MAIN', answered: true },
    { id: id(3), phase: 'SCENARIO', kind: 'MAIN', answered: true },
  ];

  it('điểm tổng lấy từ điểm từng câu theo trọng số, bỏ qua overallScore AI đưa', () => {
    // (6×0,5 + 8×1,5 + 6×1,5) / 3,5 = 24 / 3,5 = 6,86 → 6,9
    const result = validateEvaluationResult(evaluation([6, 8, 6], 7), refs);
    expect(result.overallScore).toBe(6.9);
  });

  it('câu bỏ trống bị ép 0 dù AI cho điểm', () => {
    const result = validateEvaluationResult(evaluation([6, 8, 6], 4), refs.map((r, i) => (i === 1 ? { ...r, answered: false } : r)));
    expect(result.evaluations[1].score).toBe(0);
    // (6×0,5 + 0×1,5 + 6×1,5) / 3,5 = 12 / 3,5 = 3,43 → 3,4
    expect(result.overallScore).toBe(3.4);
  });

  it('5 câu đều 3/10 nhưng 4 chiều 8/10 → bị từ chối và được phép thử lại', () => {
    const fiveRefs = [1, 2, 3, 4, 5].map((n) => ({ id: id(n) }));
    let caught: unknown;
    try {
      validateEvaluationResult(evaluation([3, 3, 3, 3, 3], 8), fiveRefs);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AiInconsistentOutputError);
    expect(classifyProviderError(caught)).toEqual({ retryable: true, safeCode: 'AI_OUTPUT_INVALID' });
  });
});
