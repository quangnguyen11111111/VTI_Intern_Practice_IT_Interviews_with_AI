// Tác dụng: Kiểm thử hàm điểm sơ bộ 0 token (C1): điểm câu = độ phủ × 10, câu bỏ trống = 0, điểm tổng
//   dùng cùng trọng số giai đoạn với điểm chính thức; trần 6/10 mỗi câu (F-01).
import { describe, expect, it } from 'vitest';
import 'reflect-metadata';
import { buildProvisionalEvaluation, PROVISIONAL_SCORE_CAP } from '../../src/services/interview/provisional-evaluation';
import { CURATED_QUESTIONS } from '../../src/seeds/question-bank-curated.data';

const KP = [
  { label: { en: 'Explains event loop phases', vi: 'Giải thích các pha event loop' }, weight: 0.6, aliases: ['event loop'] },
  { label: { en: 'Mentions microtask queue', vi: 'Nhắc hàng đợi microtask' }, weight: 0.4, aliases: ['microtask'] },
];

describe('buildProvisionalEvaluation', () => {
  it('câu trúng ý chính được điểm cao hơn câu chung chung; câu bỏ qua = 0', () => {
    const result = buildProvisionalEvaluation(
      [
        { id: 'q1', phase: 'JD_TECHNICAL', kind: 'MAIN', expectedKeyPoints: KP },
        { id: 'q2', phase: 'JD_TECHNICAL', kind: 'MAIN', expectedKeyPoints: KP },
        { id: 'q3', phase: 'OPENING', kind: 'MAIN', expectedKeyPoints: KP },
      ],
      [
        { questionId: 'q1', state: 'ANSWERED', candidateAnswer: 'Tôi giải thích event loop và microtask queue, có ví dụ trong dự án 2023.' },
        { questionId: 'q2', state: 'ANSWERED', candidateAnswer: 'Cái này em cũng biết sơ sơ thôi.' },
        { questionId: 'q3', state: 'SKIPPED' },
      ],
      new Date('2026-11-25T00:00:00Z')
    );
    const [q1, q2, q3] = result.items;
    expect(q1.score).toBeGreaterThan(q2.score);
    expect(q1.missingKeyPoints).toBe(0);
    expect(q2.missingKeyPoints).toBe(2);
    expect(q3).toEqual({ questionId: 'q3', score: 0, quality: 'SKIPPED', missingKeyPoints: 2 });
    // Diem tong theo trong so giai doan: (q1×1,5 + q2×1,5 + 0×0,5) / 3,5
    const expected = Math.round(((q1.score * 1.5 + q2.score * 1.5) / 3.5) * 10) / 10;
    expect(result.overallScore).toBe(expected);
    expect(result.computedAt.toISOString()).toBe('2026-11-25T00:00:00.000Z');
  });

  it('F-01: điểm sơ bộ mỗi câu không vượt quá 6/10, kể cả câu đủ từ khoá nhưng nói sai', () => {
    const q = CURATED_QUESTIONS.find((item) => item.code === 'QC-FE-FRESHER-01')!;
    const question = {
      id: 'q1',
      phase: 'JD_TECHNICAL',
      kind: 'MAIN',
      type: q.type,
      content: { en: q.en, vi: q.vi },
      expectedKeyPoints: q.keyPoints.map((kp) => ({ label: { en: kp.en, vi: kp.vi }, weight: kp.weight, aliases: kp.aliases })),
    };
    // Sai: dao vai tro props / state, "tu con len cha". Do phu 0 token van coi la trung ca 3 y.
    const wrong =
      'State do component cha truyền xuống và chỉ đọc, props thì render lại khi đổi, dữ liệu đi một chiều từ con lên cha.';
    for (const answer of [wrong, q.answer.vi]) {
      const result = buildProvisionalEvaluation([question], [{ questionId: 'q1', state: 'ANSWERED', candidateAnswer: answer }]);
      expect(result.items[0].score).toBeLessThanOrEqual(PROVISIONAL_SCORE_CAP);
      expect(result.overallScore).toBeLessThanOrEqual(PROVISIONAL_SCORE_CAP);
    }
  });

  it('câu không có trong bản nộp coi như bỏ trống', () => {
    const result = buildProvisionalEvaluation([{ id: 'q1', expectedKeyPoints: KP }], []);
    expect(result.items[0]).toMatchObject({ score: 0, quality: 'SKIPPED' });
    expect(result.overallScore).toBe(0);
  });
});
