// Tác dụng: Kiểm thử F-01 phần 2 (30/11/2026) trên cả 45 câu C2: câu đủ từ khoá nhưng NÓI SAI bị nhận ra (misconception)
//   và không được STRONG; câu ĐÚNG diễn đạt khác đáp án mẫu được ≥ OK và ≥ 2/3 ý; đáp án mẫu không bị bắt nhầm.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { CURATED_QUESTIONS } from '../../src/seeds/question-bank-curated.data';
import { CURATED_MISCONCEPTIONS } from '../../src/seeds/question-bank-misconceptions.data';
import {
  assessAnswer,
  keyPointReport,
  literalWords,
  MISCONCEPTION_CAP,
} from '../../src/services/conversation/AnswerAssessor';
import { ANSWER_ASSESSOR_CASES } from '../helpers/answer-assessor-cases';

type Q = (typeof CURATED_QUESTIONS)[number];

const kpsOf = (q: Q) =>
  q.keyPoints.map((kp) => ({ label: { en: kp.en, vi: kp.vi }, weight: kp.weight, aliases: kp.aliases, misconceptions: kp.misconceptions }));
const assessQ = (q: Q, answer: string) =>
  assessAnswer({ answer, expectedKeyPoints: kpsOf(q), questionText: [q.en, q.vi], phase: 'JD_TECHNICAL', questionType: q.type, techMentions: 1 });
const reportQ = (q: Q, answer: string) => keyPointReport({ answer, expectedKeyPoints: kpsOf(q), questionText: [q.en, q.vi] });
const question = (code: string) => CURATED_QUESTIONS.find((q) => q.code === code)!;

describe('Dữ liệu misconception (F-01)', () => {
  it('cả 45 câu đều có ít nhất một misconception và có câu thử; mã câu / chỉ số ý chính đều tồn tại', () => {
    expect(CURATED_QUESTIONS).toHaveLength(45);
    for (const q of CURATED_QUESTIONS) {
      expect(q.keyPoints.some((kp) => (kp.misconceptions ?? []).length > 0), q.code).toBe(true);
      expect(ANSWER_ASSESSOR_CASES[q.code], q.code).toBeDefined();
    }
    for (const [code, byIndex] of Object.entries(CURATED_MISCONCEPTIONS)) {
      const q = question(code);
      expect(q, code).toBeDefined();
      for (const [index, list] of Object.entries(byIndex)) {
        expect(Number(index), code).toBeLessThan(q.keyPoints.length);
        // Moi cum sau khi chuan hoa phai con chu (cum rong lam ca muc bi bo qua).
        for (const m of list) for (const part of m.split('+')) expect(literalWords(part).length, `${code} "${m}"`).toBeGreaterThan(0);
      }
    }
  });

  it('không đáp án mẫu (vi + en) và không câu diễn đạt khác nào bị bắt nhầm là nói sai', () => {
    const falseAlarms: string[] = [];
    for (const q of CURATED_QUESTIONS) {
      for (const [label, answer] of [['vi', q.answer.vi], ['en', q.answer.en], ['paraphrase', ANSWER_ASSESSOR_CASES[q.code].paraphrase]]) {
        const wrong = reportQ(q, answer).filter((item) => item.misconception);
        if (wrong.length > 0) falseAlarms.push(`${q.code} ${label}: ${wrong.map((w) => w.label.en).join(' | ')}`);
      }
    }
    expect(falseAlarms).toEqual([]);
  });
});

describe('AnswerAssessor: đủ từ khoá nhưng nói sai không được STRONG (F-01)', () => {
  it('ví dụ trong báo cáo kiểm thử: đảo props / state, "từ con lên cha" → không STRONG, 2 ý bị đánh dấu nói sai', () => {
    const q = question('QC-FE-FRESHER-01');
    const answer = 'State do component cha truyền xuống và chỉ đọc, props thì render lại khi đổi, dữ liệu đi một chiều từ con lên cha.';
    const result = assessQ(q, answer);
    expect(result.quality).not.toBe('STRONG');
    expect(result.coverage).toBeLessThanOrEqual(MISCONCEPTION_CAP);
    expect(result.misconceptionKeyPoints).toHaveLength(2);
    const report = reportQ(q, answer);
    expect(report.filter((item) => item.misconception).map((item) => item.covered)).toEqual([false, false]);
  });

  it('45 câu: đáp án mẫu + một phát biểu sai → nhận ra ý nói sai, coverage ≤ trần, không STRONG', () => {
    const missed: string[] = [];
    for (const q of CURATED_QUESTIONS) {
      const result = assessQ(q, `${q.answer.vi} ${ANSWER_ASSESSOR_CASES[q.code].wrong}`);
      if (result.misconceptionKeyPoints.length === 0 || result.quality === 'STRONG' || result.coverage > MISCONCEPTION_CAP) {
        missed.push(`${q.code}: ${result.quality} ${result.coverage}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it('45 câu: chỉ riêng phát biểu sai (không kèm đáp án mẫu) không bao giờ STRONG', () => {
    for (const q of CURATED_QUESTIONS) {
      expect(assessQ(q, ANSWER_ASSESSOR_CASES[q.code].wrong).quality, q.code).not.toBe('STRONG');
    }
  });

  it('phủ định không bị bắt nhầm: "không được sửa trực tiếp props", "tránh chiều rộng cố định", "thay vì thêm Thread.sleep"', () => {
    const fe1 = question('QC-FE-FRESHER-01');
    expect(reportQ(fe1, 'Component con không được sửa trực tiếp props, props do cha truyền xuống.').some((i) => i.misconception)).toBe(false);
    expect(reportQ(fe1, 'Component con có thể sửa trực tiếp props nếu muốn.').some((i) => i.misconception)).toBe(true);
    const fe5 = question('QC-FE-JUNIOR-05');
    expect(reportQ(fe5, 'Em tránh dùng chiều rộng cố định bằng px.').some((i) => i.misconception)).toBe(false);
    const qa1 = question('QC-QA-JUNIOR-01');
    expect(reportQ(qa1, 'Thay vì thêm Thread.sleep em dùng explicit wait.').some((i) => i.misconception)).toBe(false);
    expect(reportQ(qa1, 'Em sẽ thêm Thread.sleep cho chắc.').some((i) => i.misconception)).toBe(true);
  });
});

describe('AnswerAssessor: câu đúng diễn đạt khác đáp án mẫu (F-01)', () => {
  it('ví dụ trong báo cáo kiểm thử (persona P1 diễn đạt lại) → ≥ OK và ≥ 2/3 ý', () => {
    const q = question('QC-FE-FRESHER-01');
    const answer =
      'Props là tham số đầu vào mà thằng bên ngoài đưa cho component, bên trong không được thay. State là bộ nhớ riêng của component, ' +
      'mỗi lần đổi thì React vẽ lại UI. Hai component cạnh nhau muốn xài chung dữ liệu thì đặt dữ liệu ở tầng bao ngoài.';
    const result = assessQ(q, answer);
    expect(result.quality).not.toBe('WEAK');
    expect(reportQ(q, answer).filter((i) => i.covered).length).toBeGreaterThanOrEqual(2);
  });

  it('45 câu: câu diễn đạt khác được ≥ OK và ≥ 2/3 ý chính', () => {
    const failed: string[] = [];
    for (const q of CURATED_QUESTIONS) {
      const answer = ANSWER_ASSESSOR_CASES[q.code].paraphrase;
      const result = assessQ(q, answer);
      const covered = reportQ(q, answer).filter((i) => i.covered).length;
      if (result.quality === 'WEAK' || covered < 2) failed.push(`${q.code}: ${result.quality} ${result.coverage} ${covered}/3`);
    }
    expect(failed).toEqual([]);
  });
});

// F-01 phần 3 (08/12/2026): ứng viên nhắc lại cách sai để BÁC BỎ thì không bị tính là nói sai.
describe('AnswerAssessor: câu phản bác cách sai không bị bắt nhầm (F-01 phần 3)', () => {
  const wrongKps = (code: string, answer: string) =>
    reportQ(question(code), answer).flatMap((item, i) => (item.misconception ? [`KP${i + 1}`] : []));

  it.each([
    // 4 trường hợp phát hiện khi duyệt C2 ngày 08/12/2026
    ['QC-FE-SENIOR-04', 'Nhiều người nghĩ localStorage an toàn hơn nhưng thực ra script độc đọc được, nên dùng cookie HttpOnly.'],
    ['QC-BE-SENIOR-04', 'Anti-pattern hay gặp là shared database, nên mỗi service sở hữu dữ liệu riêng.'],
    ['QC-QA-JUNIOR-01', 'Nhiều người hay tăng sleep lên nhưng đó là cách sai, nên dùng explicit wait.'],
    ['QC-QA-SENIOR-04', 'Mục tiêu là sửa quy trình chứ đừng tìm người chịu trách nhiệm để kỷ luật.'],
    // Biến thể: dấu phẩy tách mệnh đề, tiếng Anh, "cạm bẫy", "chớ"
    ['QC-FE-SENIOR-04', 'Nhiều người nghĩ localStorage an toàn hơn, nhưng thực ra mọi script trên trang đều đọc được.'],
    ['QC-FE-SENIOR-04', 'Many people think localStorage is safe, but any injected script can read it.'],
    ['QC-BE-JUNIOR-04', 'Cạm bẫy hay gặp là để access token sống thật lâu cho tiện.'],
    ['QC-QA-JUNIOR-01', 'Chớ tăng sleep, hãy dùng WebDriverWait.'],
  ])('%s: "%s" → không ý nào bị đánh dấu nói sai', (code, answer) => {
    expect(wrongKps(code, answer)).toEqual([]);
  });

  it.each([
    // Nói sai thật vẫn bị bắt
    ['QC-FE-SENIOR-04', 'localStorage an toàn hơn cookie nên em lưu token ở đó.', 'KP2'],
    ['QC-FE-SENIOR-04', 'Nhiều người nghĩ localStorage an toàn hơn và đúng là vậy.', 'KP2'],
    ['QC-BE-SENIOR-04', 'Các service dùng chung một database cho đơn giản.', 'KP3'],
    ['QC-QA-JUNIOR-01', 'Em sẽ tăng sleep lên 10 giây là hết lỗi.', 'KP1'],
    ['QC-QA-SENIOR-04', 'Nên kỷ luật người gây lỗi để lần sau cẩn thận hơn.', 'KP2'],
    // Từ "sai lầm" bị phủ định thì không còn là phản bác
    ['QC-QA-JUNIOR-01', 'Tăng sleep lên không phải sai lầm, cứ làm vậy là ổn.', 'KP1'],
    // "dùng" (không phải "đừng") không được tính là phủ định
    ['QC-BE-SENIOR-04', 'Em dùng shared database cho mọi service.', 'KP3'],
  ])('%s: "%s" → vẫn đánh dấu %s nói sai', (code, answer, kp) => {
    expect(wrongKps(code, answer)).toContain(kp);
  });
});
