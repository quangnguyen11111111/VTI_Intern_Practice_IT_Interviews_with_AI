// Tác dụng: Kiểm thử chặn file JD/CV xấu trước khi gọi AI.
import { describe, expect, it } from 'vitest';
import { ParseQualityGuard, REJECT_REASON_MESSAGES } from '../../src/services/intake/ParseQualityGuard';

const guard = new ParseQualityGuard();

const GOOD_CV = `
Nguyen Van A
Kinh nghiem
Backend Developer tai Cong ty X, 2020-2023. Xay dung API bang Node.js va MongoDB.
Ky nang
Node.js, Express, MongoDB, Docker, Git
Hoc van
Dai hoc Bach Khoa, Cong nghe thong tin, 2020
`.repeat(3);

describe('ParseQualityGuard', () => {
  it('accepts a normal, well-structured CV text', () => {
    const result = guard.evaluate(GOOD_CV);
    expect(result.accepted).toBe(true);
  });

  it('rejects text with no text layer (too short)', () => {
    const result = guard.evaluate('short');
    expect(result.accepted).toBe(false);
    expect(result.rejectReason).toBe('CV_NO_TEXT_LAYER');
  });

  // F-11 (03/12/2026): chu DAN qua ngan khong bi bao la "anh scan".
  it('reports pasted text that is too short as CV_TOO_SHORT / JD_TOO_SHORT, not as a scanned image', () => {
    const shortCv = 'Nguyen Van A. Kinh nghiem: thuc tap React 3 thang. Ky nang: JavaScript, HTML, CSS.';
    const cv = guard.evaluate(shortCv, 'CV', { pasted: true });
    expect(cv.accepted).toBe(false);
    expect(cv.rejectReason).toBe('CV_TOO_SHORT');
    expect(REJECT_REASON_MESSAGES.CV_TOO_SHORT).toContain('quá ngắn');
    expect(REJECT_REASON_MESSAGES.CV_TOO_SHORT).not.toContain('scan');

    expect(guard.evaluate('Tuyen React dev', 'JD', { pasted: true }).rejectReason).toBe('JD_TOO_SHORT');
    // Tai file (khong pasted) van giu ma cu.
    expect(guard.evaluate(shortCv, 'CV').rejectReason).toBe('CV_NO_TEXT_LAYER');
    expect(guard.evaluate('Tuyen React dev', 'JD').rejectReason).toBe('JD_NO_TEXT_LAYER');
  });

  it('rejects unreadable text with a low alpha ratio', () => {
    const garbage = '%$#@!^&*()_+={}[]|\\:;<>,.?/~`'.repeat(20);
    const result = guard.evaluate(garbage);
    expect(result.accepted).toBe(false);
    expect(result.rejectReason).toBe('CV_UNREADABLE');
  });

  it('rejects text with heavy column interleaving (CV_LAYOUT_COMPLEX)', () => {
    const interleaved = Array.from({ length: 40 }, () => 'Experience Section        Education Column').join('\n');
    const result = guard.evaluate(interleaved);
    expect(result.accepted).toBe(false);
    expect(result.rejectReason).toBe('CV_LAYOUT_COMPLEX');
  });

  it('rejects a document with no recognizable CV sections and little text (CV_NOT_A_CV)', () => {
    const notACv = 'Dear customer, thank you for your purchase. '.repeat(10);
    const result = guard.evaluate(notACv);
    expect(result.accepted).toBe(false);
    expect(result.rejectReason).toBe('CV_NOT_A_CV');
  });
});

describe('ParseQualityGuard — language detection', () => {
  it('detects VI when Vietnamese diacritics are present with few Latin-only words', () => {
    const vietnameseText = 'Xin chào, tôi là kỹ sư phần mềm. Rất vui được chia sẻ hồ sơ của tôi với bạn. '.repeat(5);
    const result = guard.evaluate(vietnameseText);
    expect(result.quality.languageDetected).toBe('VI');
  });
});
