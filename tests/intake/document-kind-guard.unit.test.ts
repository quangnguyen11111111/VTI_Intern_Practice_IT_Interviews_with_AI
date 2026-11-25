// Tác dụng: Kiểm thử bộ chấm "giống CV / giống JD" (DocumentKindClassifier) và ParseQualityGuard theo loại
//   tài liệu: chặn file không phải CV/JD và tải nhầm ô (JD vào ô CV, CV vào ô JD).
import { describe, expect, it } from 'vitest';
import { judgeDocumentKind, scoreDocumentKind } from '../../src/services/intake/DocumentKindClassifier';
import { ParseQualityGuard, REJECT_REASON_MESSAGES } from '../../src/services/intake/ParseQualityGuard';
import { CV_EN, CV_VI, INVOICE, JD_EN, JD_VI, TECH_ARTICLE } from '../helpers/intake-documents';

const guard = new ParseQualityGuard();

describe('DocumentKindClassifier', () => {
  it.each([
    ['CV tiếng Việt', CV_VI],
    ['CV tiếng Anh', CV_EN],
  ])('%s: điểm CV cao, điểm JD thấp', (_name, text) => {
    const scores = scoreDocumentKind(text);
    expect(scores.cv).toBeGreaterThanOrEqual(4);
    expect(scores.cv).toBeGreaterThan(scores.jd + 2);
    expect(judgeDocumentKind(scores, 'CV')).toBe('OK');
    expect(judgeDocumentKind(scores, 'JD')).toBe('LOOKS_LIKE_OTHER_KIND');
  });

  it.each([
    ['JD tiếng Việt', JD_VI],
    ['JD tiếng Anh', JD_EN],
  ])('%s: điểm JD cao, điểm CV thấp', (_name, text) => {
    const scores = scoreDocumentKind(text);
    expect(scores.jd).toBeGreaterThanOrEqual(4);
    expect(scores.jd).toBeGreaterThan(scores.cv + 2);
    expect(judgeDocumentKind(scores, 'JD')).toBe('OK');
    expect(judgeDocumentKind(scores, 'CV')).toBe('LOOKS_LIKE_OTHER_KIND');
  });

  it.each([
    ['bài viết kỹ thuật', TECH_ARTICLE],
    ['hoá đơn', INVOICE],
  ])('%s: không đủ dấu hiệu của cả CV lẫn JD', (_name, text) => {
    const scores = scoreDocumentKind(text);
    expect(judgeDocumentKind(scores, 'CV')).toBe('NOT_EXPECTED_KIND');
    expect(judgeDocumentKind(scores, 'JD')).toBe('NOT_EXPECTED_KIND');
  });

  it('chỉ coi là tiêu đề khi đứng đầu dòng, không đếm từ "skills" lẫn trong câu văn', () => {
    const inSentence = scoreDocumentKind('Bài này nói về các skills và projects mà lập trình viên cần trong công việc hằng ngày của họ.');
    expect(inSentence.cvSignals).not.toContain('skills_heading');
    expect(inSentence.cvSignals).not.toContain('projects_heading');
    const asHeading = scoreDocumentKind('1. KỸ NĂNG\nReact, Node.js\nSkills: Docker, Git');
    expect(asHeading.cvSignals).toContain('skills_heading');
  });

  it('nhận chữ "đ" khi bỏ dấu ("Địa điểm làm việc", "đến nay")', () => {
    const scores = scoreDocumentKind('Địa điểm làm việc: Hà Nội\nCông ty A 2019 đến nay');
    expect(scores.jdSignals).toContain('location_heading');
    expect(scores.cvSignals).toContain('date_range');
  });
});

describe('ParseQualityGuard theo loại tài liệu', () => {
  it('ô CV: nhận CV thật', () => {
    expect(guard.evaluate(CV_VI, 'CV').accepted).toBe(true);
    expect(guard.evaluate(CV_EN, 'CV').accepted).toBe(true);
  });

  it('ô CV: tải nhầm JD → CV_LOOKS_LIKE_JD', () => {
    expect(guard.evaluate(JD_VI, 'CV').rejectReason).toBe('CV_LOOKS_LIKE_JD');
    expect(guard.evaluate(JD_EN, 'CV').rejectReason).toBe('CV_LOOKS_LIKE_JD');
  });

  it('ô CV: văn bản dài không phải CV vẫn bị chặn (trước đây ≥800 ký tự là lọt)', () => {
    const longArticle = `${TECH_ARTICLE}\n${TECH_ARTICLE}\n${TECH_ARTICLE}`;
    expect(longArticle.replace(/\s/g, '').length).toBeGreaterThan(800);
    expect(guard.evaluate(longArticle, 'CV').rejectReason).toBe('CV_NOT_A_CV');
    expect(guard.evaluate(INVOICE, 'CV').rejectReason).toBe('CV_NOT_A_CV');
  });

  it('ô JD: nhận JD thật, kể cả JD ngắn vài dòng', () => {
    expect(guard.evaluate(JD_VI, 'JD').accepted).toBe(true);
    expect(guard.evaluate(JD_EN, 'JD').accepted).toBe(true);
    const shortJd = 'Tuyển dụng Frontend Developer\nYêu cầu: React, TypeScript, ít nhất 1 năm kinh nghiệm.\nQuyền lợi: lương tháng 13.';
    expect(guard.evaluate(shortJd, 'JD').accepted).toBe(true);
  });

  it('ô JD: tải nhầm CV → JD_LOOKS_LIKE_CV', () => {
    expect(guard.evaluate(CV_VI, 'JD').rejectReason).toBe('JD_LOOKS_LIKE_CV');
    expect(guard.evaluate(CV_EN, 'JD').rejectReason).toBe('JD_LOOKS_LIKE_CV');
  });

  it('ô JD: file bừa → JD_NOT_A_JD; quá ngắn → JD_NO_TEXT_LAYER; ký tự rác → JD_UNREADABLE', () => {
    expect(guard.evaluate(TECH_ARTICLE, 'JD').rejectReason).toBe('JD_NOT_A_JD');
    expect(guard.evaluate(INVOICE, 'JD').rejectReason).toBe('JD_NOT_A_JD');
    expect(guard.evaluate('Node.js required', 'JD').rejectReason).toBe('JD_NO_TEXT_LAYER');
    expect(guard.evaluate('%$#@!^&*()_+={}[]|\\:;<>,.?/~`'.repeat(10), 'JD').rejectReason).toBe('JD_UNREADABLE');
  });

  it('mặc định vẫn là ô CV (tương thích các chỗ gọi cũ)', () => {
    expect(guard.evaluate(JD_VI).rejectReason).toBe('CV_LOOKS_LIKE_JD');
  });

  it('mọi mã từ chối đều có thông báo tiếng Việt cho người dùng', () => {
    for (const message of Object.values(REJECT_REASON_MESSAGES)) {
      expect(message.length).toBeGreaterThan(10);
    }
    expect(REJECT_REASON_MESSAGES.CV_LOOKS_LIKE_JD).toMatch(/JD/);
    expect(REJECT_REASON_MESSAGES.JD_LOOKS_LIKE_CV).toMatch(/CV/);
  });
});
