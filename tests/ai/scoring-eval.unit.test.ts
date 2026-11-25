// Tác dụng: Kiểm thử bộ đánh giá chấm điểm C3 (không gọi AI): dữ liệu hợp lệ (câu có thật trong ngân hàng, mỗi buổi
//   đủ 5 loại câu trả lời) và báo cáo tính đúng độ lệch chuẩn, tỉ lệ đúng khoảng, vi phạm thứ hạng.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { CURATED_QUESTIONS } from '../../src/seeds/question-bank-curated.data';
import { EXPECTED_RANGE, SCORING_EVAL_SET } from '../../src/scripts/scoring-eval-set';
import { buildReport, idOf } from '../../src/scripts/scoring-eval';
import { evaluationPrompt } from '../../src/services/ai/prompt-security';

describe('Bộ dữ liệu đánh giá chấm điểm (C3)', () => {
  it('5 buổi × 5 câu, câu có thật trong ngân hàng C2, mỗi buổi đủ 5 loại câu trả lời, không trùng câu trong buổi', () => {
    const codes = new Set(CURATED_QUESTIONS.map((q) => q.code));
    expect(SCORING_EVAL_SET).toHaveLength(5);
    for (const session of SCORING_EVAL_SET) {
      expect(session.items, session.id).toHaveLength(5);
      expect(new Set(session.items.map((i) => i.kind)), session.id).toEqual(new Set(Object.keys(EXPECTED_RANGE)));
      expect(new Set(session.items.map((i) => i.questionCode)).size, session.id).toBe(5);
      for (const item of session.items) {
        expect(codes.has(item.questionCode), item.questionCode).toBe(true);
        expect(item.answer.length, item.questionCode).toBeGreaterThan(60);
      }
    }
  });
});

describe('Dữ liệu đi qua được ranh giới prompt chấm điểm (không gọi AI)', () => {
  it('id câu là 24 hex cố định, evaluationPrompt nhận cả 5 buổi', () => {
    expect(idOf('QC-FE-FRESHER-01')).toMatch(/^[a-f0-9]{24}$/);
    expect(idOf('QC-FE-FRESHER-01')).toBe(idOf('QC-FE-FRESHER-01'));
    for (const session of SCORING_EVAL_SET) {
      const questions = session.items.map((item) => {
        const q = CURATED_QUESTIONS.find((c) => c.code === item.questionCode)!;
        return { id: idOf(item.questionCode), content: { en: q.en, vi: q.vi }, phase: item.phase, kind: 'MAIN', expectedKeyPoints: q.keyPoints.map((kp) => kp.en) };
      });
      const answers = session.items.map((item) => ({ questionId: idOf(item.questionCode), candidateAnswer: item.answer }));
      expect(() => evaluationPrompt(questions, answers, { position: session.position, seniority: session.seniority }), session.id).not.toThrow();
    }
  });
});

describe('buildReport', () => {
  const session = SCORING_EVAL_SET[0];
  // Diem gia cho 3 lan cham: dung thu hang, mot cau GENERIC lech khoang o lan 3.
  const scoreFor = (kind: string, run: number) =>
    ({ STRONG: 8, PARTIAL: 5, WEAK: 2, REPEAT_QUESTION: 1, GENERIC: run === 3 ? 4 : 1 })[kind] as number;
  const results = {
    model: 'test-model',
    temperature: 0.2,
    promptVersion: 'SEC03-v4',
    failures: [],
    runs: Object.fromEntries(
      [1, 2, 3].map((run) => [
        `${run}:${session.id}`,
        {
          at: '',
          attempts: 1,
          scores: Object.fromEntries(session.items.map((item) => [item.questionCode, scoreFor(item.kind, run)])),
          overallScore: 0,
          dimensions: {},
          tokens: { prompt: 900, output: 300, total: 1200 },
        },
      ])
    ),
  };

  it('tính đúng tỉ lệ đúng khoảng, độ lệch chuẩn và không báo vi phạm thứ hạng khi thứ hạng đúng', () => {
    const report = buildReport(results, 3);
    expect(report).toContain('Lần gọi đã xong: **3/15**');
    // 15 diem, 1 diem GENERIC = 4 nam ngoai 0-3.
    expect(report).toContain('93.33% (14/15)');
    // GENERIC 1,1,4 -> SD mau = sqrt(3) ~ 1.73; cac cau khac SD 0.
    expect(report).toContain('lớn nhất 1.73');
    expect(report).toContain('| Thứ hạng trong từng buổi: tốt > một phần > yếu ≥ lừa | 0 vi phạm | 0 vi phạm | ✅ |');
    expect(report).toContain('trung bình **1200**');
  });

  it('báo vi phạm khi câu tốt không được chấm cao hơn câu một phần', () => {
    const swapped = JSON.parse(JSON.stringify(results));
    for (const run of Object.values(swapped.runs) as any[]) {
      for (const item of session.items) if (item.kind === 'STRONG') run.scores[item.questionCode] = 4;
    }
    expect(buildReport(swapped, 3)).toContain(`${session.id}: STRONG ≤ PARTIAL`);
  });
});
