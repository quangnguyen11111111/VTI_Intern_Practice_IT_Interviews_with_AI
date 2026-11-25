// Tác dụng: Kiểm thử FitComparison (so sánh 2 lần đánh giá trước / sau): cải thiện, giảm, không đổi theo độ khớp
//   hoặc theo bậc trạng thái, yêu cầu chỉ có ở một phía, sắp xếp và đếm.
import { describe, expect, it } from 'vitest';
import { compareAssessments } from '../../src/services/fit/FitComparison';

const assessment = (id: string, score: number, breakdown: Array<[string, any, number]>) => ({
  _id: id,
  score,
  band: score >= 75 ? 'STRONG' : 'MODERATE',
  mustCoverage: score / 100,
  niceCoverage: 0,
  computedAt: new Date('2026-11-01'),
  breakdown: breakdown.map(([requirementId, status, matchStrength]) => ({ requirementId, status, matchStrength })),
}) as any;

describe('compareAssessments', () => {
  it('phân loại thay đổi từng yêu cầu, sắp IMPROVED → REGRESSED → UNCHANGED, đếm và lấy nhãn', () => {
    const before = assessment('a1', 50, [
      ['R-STRENGTH-UP', 'PARTIAL', 0.4],
      ['R-STRENGTH-DOWN', 'MET', 0.9],
      ['R-RANK-UP', 'WEAK_EVIDENCE', 0.5],
      ['R-RANK-DOWN', 'PARTIAL', 0.5],
      ['R-SAME', 'MET', 1],
      ['R-REMOVED', 'MISSING', 0],
    ]);
    const after = assessment('a2', 80, [
      ['R-STRENGTH-UP', 'PARTIAL', 0.8],
      ['R-STRENGTH-DOWN', 'MET', 0.6],
      ['R-RANK-UP', 'PARTIAL', 0.505],
      ['R-RANK-DOWN', 'WEAK_EVIDENCE', 0.495],
      ['R-SAME', 'MET', 1],
      ['R-NEW', 'MISSING', 0],
    ]);
    const result = compareAssessments(before, after, new Map([['R-SAME', 'Nhãn giữ nguyên']]));
    const change = Object.fromEntries(result.items.map((i) => [i.requirementId, i.change]));
    expect(change).toEqual({
      'R-STRENGTH-UP': 'IMPROVED',
      'R-RANK-UP': 'IMPROVED',
      'R-STRENGTH-DOWN': 'REGRESSED',
      'R-RANK-DOWN': 'REGRESSED',
      'R-SAME': 'UNCHANGED',
      'R-NEW': 'UNCHANGED',
      'R-REMOVED': 'UNCHANGED',
    });
    expect(result.items.map((i) => i.change)).toEqual(['IMPROVED', 'IMPROVED', 'REGRESSED', 'REGRESSED', 'UNCHANGED', 'UNCHANGED', 'UNCHANGED']);
    expect(result.items.find((i) => i.requirementId === 'R-SAME')!.label).toBe('Nhãn giữ nguyên');
    expect(result.items.find((i) => i.requirementId === 'R-NEW')!.before).toBeNull();
    expect(result.items.find((i) => i.requirementId === 'R-REMOVED')!.after).toBeNull();
    expect(result).toMatchObject({ previousAssessmentId: 'a1', scoreBefore: 50, scoreAfter: 80, scoreDelta: 30, improvedCount: 2, regressedCount: 2 });
  });
});
