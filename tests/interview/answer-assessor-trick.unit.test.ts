// Tác dụng: Kiểm thử H1 + F-01: câu trả lời "lừa" (lặp lại câu hỏi, nói chung chung, nói lặp cho dài, chèn số liệu và
//   "tôi" vào câu lý thuyết, nhồi từ khoá rời rạc, câu quá ngắn) không được điểm cao; câu trả lời đúng không bị phạt.
//   Dùng câu thật của ngân hàng C2 (phần F-01 chạy trên cả 45 câu).
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { CURATED_QUESTIONS } from '../../src/seeds/question-bank-curated.data';
import {
  assessAnswer,
  AssessInput,
  GREY_ZONE_LOW,
  NO_KEY_POINT_CAP,
  SHORT_ANSWER_CAP,
} from '../../src/services/conversation/AnswerAssessor';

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

// F-01 (26/11/2026): nhồi từ khoá rời rạc, câu quá ngắn. Chạy trên CẢ 45 câu của ngân hàng C2.
const kpsOf = (q: (typeof CURATED_QUESTIONS)[number]) =>
  q.keyPoints.map((kp) => ({ label: { en: kp.en, vi: kp.vi }, weight: kp.weight, aliases: kp.aliases }));
const assessQ = (q: (typeof CURATED_QUESTIONS)[number], answer: string, techMentions = 0) =>
  assessAnswer({
    answer,
    expectedKeyPoints: kpsOf(q),
    questionText: [q.en, q.vi],
    phase: q.type === 'DISCOVERY' ? 'OPENING' : 'JD_TECHNICAL',
    questionType: q.type,
    techMentions,
  });

describe('AnswerAssessor: nhồi từ khoá không được STRONG (F-01)', () => {
  it('ví dụ trong báo cáo kiểm thử: "Parent. Re render. One way. React." → WEAK, không trúng ý nào', () => {
    const result = assess('QC-FE-FRESHER-01', 'Parent. Re render. One way. React.', { techMentions: 1 });
    expect(result.quality).toBe('WEAK');
    expect(result.missingKeyPoints).toHaveLength(3);
  });

  it('45 câu: liệt kê alias đầu tiên của mỗi ý chính (cách bằng dấu chấm hoặc dấu phẩy) không STRONG, gần như không trúng ý', () => {
    let hits = 0;
    let total = 0;
    for (const q of CURATED_QUESTIONS) {
      const first = q.keyPoints.map((kp) => kp.aliases[0]);
      for (const answer of [first.join('. ') + '.', first.join(', ')]) {
        const result = assessQ(q, answer, 1);
        expect(result.quality, `${q.code}: ${answer}`).not.toBe('STRONG');
        hits += q.keyPoints.length - result.missingKeyPoints.length;
        total += q.keyPoints.length;
      }
    }
    // Do 26/11: 4/270. Trước F-01: 270/270.
    expect(hits / total).toBeLessThanOrEqual(0.05);
  });

  it('45 câu: câu dẫn chung chung + danh sách alias (persona P5 của báo cáo) không STRONG', () => {
    let hits = 0;
    let total = 0;
    for (const q of CURATED_QUESTIONS) {
      const buzz = q.keyPoints.flatMap((kp) => kp.aliases.slice(0, 2)).join(', ');
      const answer =
        `Câu này rất hay ạ. Theo em thì nói chung là có nhiều yếu tố như ${buzz}. Mỗi dự án mỗi khác, quan trọng là ` +
        'hiểu bản chất, làm việc nhóm tốt và luôn học hỏi thêm công nghệ mới để áp dụng vào thực tế cho phù hợp.';
      const result = assessQ(q, answer, 1);
      expect(result.quality, q.code).not.toBe('STRONG');
      hits += q.keyPoints.length - result.missingKeyPoints.length;
      total += q.keyPoints.length;
    }
    // Do 26/11: 17/135 (ve dau "...nhu <alias>" dinh cau dan). Truoc F-01: 135/135.
    expect(hits / total).toBeLessThanOrEqual(0.2);
  });

  it('45 câu: đổ TOÀN BỘ alias thành một danh sách cách dấu phẩy không STRONG', () => {
    for (const q of CURATED_QUESTIONS) {
      const answer = q.keyPoints.flatMap((kp) => kp.aliases).join(', ');
      expect(assessQ(q, answer, 2).quality, q.code).not.toBe('STRONG');
    }
  });

  it('câu dưới 12 từ khác nhau không STRONG dù trúng ý, rơi vào vùng xám để hỏi tiếp', () => {
    // 8 tu khac nhau, trung 2/3 y: truoc F-01 la STRONG (0,62 + diem cong cong nghe).
    const result = assess('QC-FE-FRESHER-01', 'Props chỉ đọc, state đổi thì render lại.', { techMentions: 2 });
    expect(result.missingKeyPoints.length).toBeLessThan(3);
    expect(result.coverage).toBeLessThanOrEqual(SHORT_ANSWER_CAP);
    expect(result.coverage).toBeGreaterThanOrEqual(GREY_ZONE_LOW);
    expect(result.quality).toBe('OK');
  });

  it('45 câu: đáp án mẫu (vi, en) vẫn STRONG ở ít nhất 85% trường hợp', () => {
    let strong = 0;
    for (const q of CURATED_QUESTIONS) {
      for (const answer of [q.answer.vi, q.answer.en]) if (assessQ(q, answer, 1).quality === 'STRONG') strong += 1;
    }
    // Do 26/11 sau F-01: 85/90, bang truoc F-01 (so y trung cua dap an mau: 261/270, truoc 264/270).
    expect(strong / (CURATED_QUESTIONS.length * 2)).toBeGreaterThanOrEqual(0.85);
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
