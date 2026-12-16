// Tác dụng: Kiểm thử thực nghiệm P6-B (scripts/selection-experiment/): ứng viên mô phỏng và hàm sinh điểm tất định,
//   ba chiến lược chọn câu đúng định nghĩa, 5 chỉ số tính đúng trên dữ liệu tính tay, chạy lại cùng seed ra y hệt.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import {
  difficultyB,
  expectedScore,
  generateCandidates,
  simulateScore,
  SimCandidate,
} from '../../src/scripts/selection-experiment/simulated-candidates';
import { BankQuestion, fixedSet, runSession } from '../../src/scripts/selection-experiment/strategies';
import { candidateMetrics, estimateTheta } from '../../src/scripts/selection-experiment/metrics';
import {
  ABLATION_RECENCY_PENALTY,
  bankOf,
  buildExperimentReport,
  pairedDiff,
  runCandidate,
  runExperiment,
} from '../../src/scripts/selection-experiment/harness';
import { DEFAULT_PRIORITY_WEIGHTS } from '../../src/services/selection/types';

const bank = bankOf('BACKEND_DEVELOPER');
const skills = [...new Set(bank.flatMap((q) => q.skills))];
const flat = (value: number): SimCandidate => ({
  id: 999,
  base: value,
  theta: new Map(skills.map((s) => [s, value])),
  cvSkills: new Set(value >= 0.5 ? skills : []),
});

describe('ứng viên mô phỏng và điểm', () => {
  it('cùng seed → cùng ứng viên; θ trong [0,1]', () => {
    const a = generateCandidates(skills, 5, 7);
    const b = generateCandidates(skills, 5, 7);
    expect(a.map((c) => [...c.theta.values()])).toEqual(b.map((c) => [...c.theta.values()]));
    expect(a.flatMap((c) => [...c.theta.values()]).every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(generateCandidates(skills, 5, 8)[0].theta).not.toEqual(a[0].theta);
  });

  it('điểm tất định theo (seed, ứng viên, câu, buổi), trong 0–10, bước 0,5; năng lực cao → kỳ vọng cao', () => {
    const [candidate] = generateCandidates(skills, 1, 3);
    const q = bank[0];
    expect(simulateScore(candidate, q, 0, 1)).toBe(simulateScore(candidate, q, 0, 1));
    for (let session = 0; session < 20; session += 1) {
      const s = simulateScore(candidate, q, session, 1);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(10);
      expect(Number.isInteger(s * 2)).toBe(true);
    }
    expect(expectedScore(0.9, 3)).toBeGreaterThan(expectedScore(0.3, 3));
    expect(expectedScore(difficultyB(3), 3)).toBeCloseTo(5, 5);
    // estimateTheta la nghich dao cua ham sinh diem (khong nhieu).
    expect(estimateTheta(expectedScore(0.6, 3), 3)).toBeCloseTo(0.6, 2);
  });
});

describe('ba chiến lược', () => {
  const answer = () => 5;
  const base = { bank, candidate: flat(0.5), history: [], seed: 1, answer };

  it('mỗi buổi đủ 5 câu, không lặp câu trong buổi', () => {
    for (const strategy of ['RANDOM', 'FIXED', 'ADAPTIVE'] as const) {
      const asked = runSession(strategy, { ...base, session: 0 });
      expect(asked, strategy).toHaveLength(5);
      expect(new Set(asked.map((q) => q.code)).size, strategy).toBe(5);
    }
  });

  it('FIXED: cùng một bộ câu cho mọi buổi, mọi ứng viên, theo ô độ khó [2,2,3,3,4]', () => {
    const codes = fixedSet(bank, 5).map((q) => q.code);
    expect(runSession('FIXED', { ...base, session: 2, candidate: flat(0.9) }).map((q) => q.code)).toEqual(codes);
    expect(fixedSet(bank, 5).map((q) => q.difficulty)).toEqual([2, 2, 3, 3, 4]);
  });

  it('RANDOM: khác seed / khác buổi thì khác bộ câu', () => {
    const a = runSession('RANDOM', { ...base, session: 0 }).map((q) => q.code);
    const b = runSession('RANDOM', { ...base, session: 1 }).map((q) => q.code);
    expect(a).not.toEqual(b);
  });

  it('ADAPTIVE: ứng viên giỏi được hỏi câu khó hơn ứng viên yếu (đổi độ khó theo điểm)', () => {
    const avg = (value: number) => {
      const candidate = flat(value);
      const asked = runSession('ADAPTIVE', { ...base, candidate, session: 0, answer: (q: BankQuestion) => Math.round(expectedScore(value, q.difficulty)) });
      return asked.reduce((sum, q) => sum + q.difficulty, 0) / asked.length;
    };
    expect(avg(0.95)).toBeGreaterThan(avg(0.05));
  });

  it('ADAPTIVE: phạt câu gần đây làm buổi sau lặp ít câu hơn so với khi tắt phạt (cùng lịch sử)', () => {
    const history = runCandidate('ADAPTIVE', bank, flat(0.5), 1, 1);
    const repeatsWith = (recencyPenalty: number) =>
      runSession('ADAPTIVE', {
        ...base,
        session: 1,
        history,
        weights: { ...DEFAULT_PRIORITY_WEIGHTS, recencyPenalty },
      }).filter((q) => history.some((h) => h.code === q.code)).length;
    expect(repeatsWith(DEFAULT_PRIORITY_WEIGHTS.recencyPenalty)).toBeLessThan(repeatsWith(0));
    expect(repeatsWith(ABLATION_RECENCY_PENALTY)).toBeLessThanOrEqual(repeatsWith(DEFAULT_PRIORITY_WEIGHTS.recencyPenalty));
  });
});

describe('5 chỉ số', () => {
  it('tính đúng trên dữ liệu tính tay', () => {
    const candidate: SimCandidate = {
      id: 1,
      base: 0.5,
      theta: new Map([['A', 0.2], ['B', 0.8], ['C', 0.5]]),
      cvSkills: new Set(),
    };
    const q = (code: string, skill: string, difficulty: number, session: number, score: number) => ({
      code, skills: [skill], difficulty, type: 'THEORY' as const, session, score,
    });
    const asked = [q('Q1', 'A', 1, 0, 3), q('Q2', 'B', 5, 0, 7), q('Q1', 'A', 1, 1, 4), q('Q3', 'B', 3, 1, 9)];
    const m = candidateMetrics(candidate, ['A', 'B', 'C'], asked);
    expect(m.skillCoverage).toBeCloseTo(2 / 3, 6);
    expect(m.repetitionRate).toBeCloseTo(1 / 2, 6); // buoi 2: Q1 lap, Q3 moi
    // |b(1)-0,2| = 0,05; |b(5)-0,8| = 0,05; 0,05; |b(3)-0,8| = 0,3 → TB 0,1125
    expect(m.difficultyFit).toBeCloseTo(0.1125, 6);
    expect(m.gapDetection).toBe(1); // lo hong A (0,2) da hoi va co diem < 5
    expect(m.estimationError).toBeGreaterThan(0);
  });

  it('ứng viên không có lỗ hổng → gapDetection null (không tính)', () => {
    expect(candidateMetrics(flat(0.9), skills, []).gapDetection).toBeNull();
  });
});

describe('harness', () => {
  it('chạy lại cùng tham số → kết quả y hệt; có đủ 3 chiến lược × 5 chỉ số × số lần lặp', () => {
    const options = { candidates: 3, sessions: 2, repeats: 2, baseSeed: 42 };
    const a = runExperiment(options);
    const b = runExperiment(options);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.values.ADAPTIVE.skillCoverage).toHaveLength(2);
    expect(a.values.FIXED.repetitionRate.every((v) => v === 1)).toBe(true);
    const report = buildExperimentReport(a);
    expect(report).toContain('| Độ phủ kỹ năng (Skill coverage) | cao |');
    expect(report).toContain('Phân tích độ nhạy');
  });

  it('pairedDiff: khoảng tin cậy chứa trung bình, chênh lệch hằng số → khoảng rộng 0', () => {
    expect(pairedDiff([3, 3, 3], [1, 1, 1])).toEqual({ mean: 2, low: 2, high: 2 });
    const d = pairedDiff([1, 2, 3, 4], [0, 0, 0, 0]);
    expect(d.low).toBeLessThan(d.mean);
    expect(d.high).toBeGreaterThan(d.mean);
  });
});
