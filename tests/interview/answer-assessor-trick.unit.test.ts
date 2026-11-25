// Tác dụng: Kiểm thử H1: câu trả lời "lừa" (lặp lại câu hỏi, nói chung chung, nói lặp cho dài, chèn số liệu và
//   "tôi" vào câu lý thuyết) phải ra WEAK; câu trả lời đúng ngắn gọn không bị phạt. Dùng câu thật của ngân hàng C2.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { CURATED_QUESTIONS } from '../../src/seeds/question-bank-curated.data';
import { assessAnswer, AssessInput, NO_KEY_POINT_CAP } from '../../src/services/conversation/AnswerAssessor';

const question = (code: string) => {
  const q = CURATED_QUESTIONS.find((item) => item.code === code);
  if (!q) throw new Error(`thieu cau ${code}`);
  return q;
};

const assess = (code: string, answer: string, extra: Partial<AssessInput> = {}) => {
  const q = question(code);
  return assessAnswer({
    answer,
    expectedKeyPoints: q.keyPoints.map((kp) => ({ label: { en: kp.en, vi: kp.vi }, weight: kp.weight, aliases: kp.aliases })),
    questionText: [q.en, q.vi],
    phase: 'JD_TECHNICAL',
    questionType: q.type,
    ...extra,
  });
};

describe('AnswerAssessor: câu trả lời lừa phải ra WEAK (H1)', () => {
  it('lặp lại câu hỏi (vi và en) không trúng ý chính nào', () => {
    const q = question('QC-FE-JUNIOR-01');
    for (const answer of [q.vi, q.en, `${q.vi} ${q.vi} Em sẽ tìm nguyên nhân rồi sửa.`]) {
      const result = assess(q.code, answer);
      expect(result.missingKeyPoints, answer).toHaveLength(q.keyPoints.length);
      expect(result.quality, answer).toBe('WEAK');
    }
  });

  it('nói chung chung, dài, có "tôi" và số liệu nhưng không có kiến thức', () => {
    const answer =
      'Màn hình React render lại quá nhiều và bị chậm thì tôi sẽ tìm nguyên nhân và sửa. Tôi nghĩ việc này rất quan trọng, ' +
      'cần phân tích kỹ, trao đổi với team và làm cẩn thận từng bước. Ví dụ trong dự án năm 2023 tôi đã gặp một màn hình ' +
      'render lại quá nhiều, tôi đã tìm nguyên nhân và sửa xong trong 2 ngày, sau đó màn hình chạy nhanh hơn 50%.';
    const result = assess('QC-FE-JUNIOR-01', answer);
    expect(result.quality).toBe('WEAK');
    expect(result.coverage).toBeLessThanOrEqual(NO_KEY_POINT_CAP);
  });

  it('ví dụ trong báo cáo đánh giá: nhắc lại tên khái niệm của câu hỏi + "ví dụ trong dự án 2023 tôi đã dùng"', () => {
    const result = assess('QC-FE-FRESHER-01', 'Tôi nghĩ props và state trong React là quan trọng, ví dụ trong dự án 2023 tôi đã dùng props và state.');
    expect(result.quality).toBe('WEAK');
  });

  it('nói lặp một câu cho dài không được cộng điểm độ dài', () => {
    const once = 'Props do component cha truyền xuống và con chỉ đọc.';
    const short = assess('QC-FE-FRESHER-01', once);
    const padded = assess('QC-FE-FRESHER-01', Array(12).fill(once).join(' '));
    expect(padded.coverage).toBe(short.coverage);
  });

  it('từ đã có trong câu hỏi không được tính là alias trúng', () => {
    const kps = [{ label: { en: 'Uses an index', vi: 'Dùng index' }, weight: 1, aliases: ['index', 'btree'] }];
    const base = { answer: 'Em sẽ thêm index cho cột đó.', expectedKeyPoints: kps };
    expect(assessAnswer(base).missingKeyPoints).toEqual([]);
    expect(assessAnswer({ ...base, questionText: ['Why would you add an index?'] }).missingKeyPoints).toEqual(['Uses an index']);
    expect(assessAnswer({ ...base, answer: 'Em thêm index kiểu btree.', questionText: ['Why would you add an index?'] }).missingKeyPoints).toEqual([]);
  });
});

describe('AnswerAssessor: không phạt câu trả lời đúng (H1)', () => {
  it('câu trả lời đúng, ngắn, không có "tôi" hay số liệu vẫn ít nhất OK', () => {
    const result = assess(
      'QC-FE-FRESHER-01',
      'Props được component cha truyền xuống, con chỉ đọc. State do component tự quản lý bằng useState, đổi state thì render lại. Dữ liệu đi một chiều.'
    );
    expect(result.missingKeyPoints).toEqual([]);
    expect(result.quality).not.toBe('WEAK');
  });

  it('số liệu và ngôi thứ nhất chỉ được cộng ở câu về bản thân (OPENING / CV_DEEP_DIVE / DISCOVERY)', () => {
    const answer = 'Tôi đã dùng useState trong 3 dự án, mỗi lần setState thì component render lại.';
    const theory = assess('QC-FE-FRESHER-01', answer);
    const opening = assess('QC-FE-FRESHER-01', answer, { phase: 'CV_DEEP_DIVE' });
    const discovery = assess('QC-FE-FRESHER-01', answer, { questionType: 'DISCOVERY', phase: null });
    expect(opening.coverage).toBeGreaterThan(theory.coverage);
    expect(discovery.coverage).toBe(opening.coverage);
  });

  it('câu về bản thân không trúng ý chính nào vẫn không bị chặn trần WEAK', () => {
    const answer =
      'Trong dự án thanh toán năm 2024 tôi phụ trách phần đối soát, tôi viết job chạy mỗi 5 phút, team có 6 người và tôi review code cho cả nhóm.';
    const result = assess('QC-FE-FRESHER-01', answer, { phase: 'OPENING' });
    expect(result.coverage).toBeGreaterThan(NO_KEY_POINT_CAP);
  });
});
