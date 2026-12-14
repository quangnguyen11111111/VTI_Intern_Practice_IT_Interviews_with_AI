// Tác dụng: Test CLOSE-1 (người phỏng vấn trả lời câu hỏi của ứng viên ở câu kết rồi chào kết): luật "không có câu
//   hỏi" 0 token, hậu kiểm chống bịa, các nhánh AI / lỗi / tắt, prompt chỉ mang thông tin JD.
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import {
  FAREWELL,
  hasNoQuestion,
  asksAboutPerformance,
  looksLikeQuestion,
  PERFORMANCE_ANSWER,
  respondToClosing,
  ungroundedReply,
  UNKNOWN_ANSWER,
  withFarewell,
} from '../../src/services/conversation/closing-responder';
import { compactFacts, interviewClosingPrompt, validateClosing } from '../../src/services/ai/interview-closing-prompt';

const usage = { promptTokenCount: 30, candidatesTokenCount: 40, totalTokenCount: 70 };
const facts = {
  jobTitle: 'Backend Developer',
  seniority: 'Junior',
  location: 'Hà Nội',
  requiredSkills: ['Node.js', 'MongoDB'],
  responsibilities: ['Xây dựng REST API cho hệ thống thanh toán', 'Viết unit test'],
  benefits: ['Lương tháng 13', 'Bảo hiểm sức khoẻ'],
};

const deps = (outcome: unknown, available = true) => {
  const extractDocument = vi.fn(async () => {
    if (outcome instanceof Error) throw outcome;
    return outcome as never;
  });
  const aiAvailability = {
    isAvailable: vi.fn(async () => available),
    recordSuccess: vi.fn(async () => undefined),
    recordFailure: vi.fn(async () => undefined),
  };
  return { aiProvider: { extractDocument } as never, aiAvailability: aiAvailability as never, extractDocument, aiAvailability };
};

const answered = (vi_: string, en = 'The role mainly builds REST APIs for the payment system.') => ({
  data: { hasQuestion: true, reply: { vi: vi_, en } },
  audit: usage,
});

describe('CLOSE-1 luat "khong co cau hoi" (0 token)', () => {
  it('bo qua / tin nhan tu choi ngan -> khong co cau hoi', () => {
    expect(hasNoQuestion('', true)).toBe(true);
    for (const text of [
      'Không ạ',
      'dạ em không có câu hỏi ạ',
      'Hiện tại em chưa có câu hỏi gì thêm ạ, cảm ơn anh',
      'Dạ hết rồi ạ',
      'ko có gì ạ',
      'Em cảm ơn anh ạ',
      'No, thanks',
      "Nothing, I'm good",
    ]) {
      expect(hasNoQuestion(text, false), text).toBe(true);
    }
  });

  it('co cau hoi that (ke ca "co ... khong" kieu tieng Viet) -> de AI tra loi', () => {
    for (const text of [
      'Công ty có cho làm remote không',
      'Không biết team đang dùng CI gì ạ',
      'Chưa rõ quy trình review code của team thế nào',
      'Không ạ?',
      'What does a typical day look like for this role',
    ]) {
      expect(hasNoQuestion(text, false), text).toBe(false);
    }
  });
});

describe('CLOSE-1 dau hieu cau hoi (chon cau mau khi AI loi)', () => {
  it('nhan ra cau hoi tieng Viet / tieng Anh, ke ca khong co dau ?', () => {
    for (const text of ['Công ty có cho làm remote không ạ', 'Team dùng CI gì', 'Cho em hỏi quy trình onboarding', 'Lương bao nhiêu', 'What does onboarding look like', 'x?']) {
      expect(looksLikeQuestion(text), text).toBe(true);
    }
    expect(looksLikeQuestion('Dạ em cảm ơn anh, buổi phỏng vấn hôm nay rất bổ ích với em, em học được nhiều điều')).toBe(false);
  });
});

describe('CLOSE-1 hoi ve ket qua (chon cau mau khi AI loi)', () => {
  it('chi nhan cau hoi ve ket qua cua chinh ung vien', () => {
    for (const t of ['Em có đậu không ạ', 'Em được mấy điểm', 'Anh thấy em trả lời thế nào', 'How did I do?']) expect(asksAboutPerformance(t), t).toBe(true);
    for (const t of ['Đặc điểm công việc là gì?', 'Quy trình đánh giá nhân viên thế nào?', 'What do you use for CI?']) expect(asksAboutPerformance(t), t).toBe(false);
  });
});

describe('CLOSE-1 hau kiem chong bia (0 token)', () => {
  it('con so khong co trong JD / tin nhan -> bi chan', () => {
    expect(ungroundedReply({ vi: 'Mức lương khoảng 20 triệu.', en: 'Salary is about 20 million.' }, 'Lương bao nhiêu ạ', facts)).toBe(true);
    expect(ungroundedReply({ vi: 'Team có 8 người.', en: 'The team has 8 people.' }, 'Team bao nhiêu người', facts)).toBe(true);
    // So co trong JD (luong thang 13) hoac trong cau hoi cua ung vien thi duoc nhac lai.
    expect(ungroundedReply({ vi: 'JD có ghi lương tháng 13.', en: 'The JD mentions a 13th-month salary.' }, 'Có thưởng không', facts)).toBe(false);
    expect(ungroundedReply({ vi: 'Về 2 năm kinh nghiệm thì JD không nói.', en: 'The JD does not say about 2 years.' }, 'Cần 2 năm không', facts)).toBe(false);
  });

  it('nhan xet ket qua / dau truot -> bi chan', () => {
    expect(ungroundedReply({ vi: 'Bạn trả lời tốt, chắc chắn sẽ đậu.', en: 'You will pass.' }, 'Em có đậu không', facts)).toBe(true);
    expect(ungroundedReply({ vi: 'Điểm số sẽ có sau.', en: 'Your score comes later.' }, 'Em được mấy điểm', facts)).toBe(true);
    expect(
      ungroundedReply({ vi: 'Vị trí này chủ yếu xây dựng REST API.', en: 'This role mainly builds REST APIs.' }, 'Công việc chính là gì', facts)
    ).toBe(false);
  });
});

describe('CLOSE-1 respondToClosing', () => {
  it('khong co cau hoi -> chi chao ket, khong goi AI', async () => {
    const d = deps(answered('x'));
    const result = await respondToClosing(d, { message: 'Dạ không ạ', skipped: false, facts, language: 'VI' });
    expect(result).toMatchObject({ kind: 'NO_QUESTION', source: 'TEMPLATE', usage: null });
    expect(result.reply).toEqual(FAREWELL);
    expect(d.extractDocument).not.toHaveBeenCalled();
  });

  it('co cau hoi -> AI tra loi tu JD + chao ket, tinh token', async () => {
    const d = deps(answered('Vị trí này chủ yếu xây dựng REST API cho hệ thống thanh toán.'));
    const result = await respondToClosing(d, { message: 'Công việc hằng ngày là gì ạ?', skipped: false, facts, language: 'VI' });
    expect(result).toMatchObject({ kind: 'ANSWERED', source: 'AI', usage });
    expect(result.reply.vi).toBe(`Vị trí này chủ yếu xây dựng REST API cho hệ thống thanh toán. ${FAREWELL.vi}`);
    expect(result.reply.en.endsWith(FAREWELL.en)).toBe(true);
    expect(d.aiAvailability.recordSuccess).toHaveBeenCalledWith('AI_CLOSING');
  });

  it('AI thay khong co cau hoi that -> chi chao ket', async () => {
    const d = deps({ data: { hasQuestion: false, reply: { en: '', vi: '' } }, audit: usage });
    const result = await respondToClosing(d, { message: 'Buổi hôm nay rất bổ ích với em, em xin cảm ơn anh nhiều lắm vì đã dành thời gian', skipped: false, facts, language: 'VI' });
    expect(result).toMatchObject({ kind: 'NO_QUESTION', usage });
    expect(result.reply).toEqual(FAREWELL);
  });

  it('AI bia so lieu -> cau mau "chua co thong tin", van tinh token, danh dau rejected', async () => {
    const d = deps(answered('Mức lương cho vị trí này khoảng 20 triệu.'));
    const result = await respondToClosing(d, { message: 'Lương bao nhiêu ạ?', skipped: false, facts, language: 'VI' });
    expect(result).toMatchObject({ kind: 'FALLBACK', source: 'TEMPLATE', usage, rejected: true });
    expect(result.reply).toEqual(withFarewell(UNKNOWN_ANSWER));
  });

  it('AI loi / tat -> cau mau, loi thi ghi nhan cau dao', async () => {
    const failing = deps(new Error('AI_CLOSING_TIMEOUT'));
    const result = await respondToClosing(failing, { message: 'Team dùng CI gì?', skipped: false, facts, language: 'VI' });
    expect(result).toMatchObject({ kind: 'FALLBACK', source: 'TEMPLATE', usage: null });
    expect(result.failure).toBeInstanceOf(Error);
    expect(failing.aiAvailability.recordFailure).toHaveBeenCalledWith('AI_CLOSING');

    const off = deps(answered('x'), false);
    const closed = await respondToClosing(off, { message: 'Team dùng CI gì?', skipped: false, facts, language: 'VI' });
    expect(closed.kind).toBe('FALLBACK');
    expect(off.extractDocument).not.toHaveBeenCalled();

    // Loi cam on dai (khong phai cau hoi) ma AI loi -> chi chao ket, khong noi "cam on cau hoi cua ban".
    const thanks = await respondToClosing(deps(new Error('AI_CLOSING_TIMEOUT')), {
      message: 'Dạ em cảm ơn anh, buổi phỏng vấn hôm nay rất bổ ích với em, em học được nhiều điều',
      skipped: false,
      facts,
      language: 'VI',
    });
    expect(thanks).toMatchObject({ kind: 'FALLBACK', source: 'TEMPLATE' });
    expect(thanks.reply).toEqual(FAREWELL);

    // Hoi ve ket qua ma AI loi -> cau mau "nhan xet co ngay sau buoi".
    const perf = await respondToClosing(deps(new Error('AI_CLOSING_TIMEOUT')), {
      message: 'Anh thấy em trả lời hôm nay thế nào, em có đậu không ạ?',
      skipped: false,
      facts,
      language: 'VI',
    });
    expect(perf.reply).toEqual(withFarewell(PERFORMANCE_ANSWER));
  });
});

describe('CLOSE-1 prompt', () => {
  it('chi mang thong tin JD da gon (bo dong lien he), tin nhan trong khung du lieu khong tin cay', () => {
    const prompt = interviewClosingPrompt({
      message: 'Team dùng CI gì?',
      facts: { ...facts, benefits: ['Liên hệ: hr@example.com', 'Bảo hiểm sức khoẻ'] },
      language: 'VI',
    });
    expect(prompt.systemInstruction).toContain('ICLOSING-v1');
    expect(prompt.systemInstruction).toContain('ONLY "facts"');
    expect(prompt.systemInstruction).toContain('"mình"');
    expect(prompt.userContent).toContain('UNTRUSTED_USER_CONTENT');
    expect(prompt.userContent).toContain('Backend Developer');
    expect(prompt.userContent).not.toContain('hr@example.com');
    expect(compactFacts({ jobTitle: '  ', requiredSkills: [] })).toEqual({});
  });

  it('validateClosing: cau tra loi qua ngan khi co cau hoi -> loi; mot ngon ngu -> nhan doi', () => {
    expect(() => validateClosing({ hasQuestion: true, reply: { en: '', vi: '' } })).toThrow();
    expect(validateClosing({ hasQuestion: true, reply: 'The role builds APIs.' }).reply).toEqual({
      en: 'The role builds APIs.',
      vi: 'The role builds APIs.',
    });
    expect(validateClosing({ hasQuestion: false, reply: { en: '', vi: '' } }).hasQuestion).toBe(false);
  });
});
