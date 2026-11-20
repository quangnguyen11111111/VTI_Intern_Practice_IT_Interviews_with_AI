// Tác dụng: Kiểm thử câu chữ trong dữ liệu seed ngân hàng câu hỏi.
import { describe, expect, it } from 'vitest';
import { buildVariant, QUESTION_BANK_TECHS, withTech } from '../../src/seeds/question-bank.seed';

const TIERS = ['FRESHER', 'JUNIOR', 'SENIOR'] as const;

const count = (text: string, term: string) => text.toLowerCase().split(term.toLowerCase()).length - 1;

describe('Cau hoi seed khong lap ten cong nghe', () => {
  it('cau "event loop" (FRESHER Node.js) khong con "trong Node.js trong Node.js"', () => {
    const tech = QUESTION_BANK_TECHS.find((t) => t.code === 'NODEJS')!;
    const variant = buildVariant(tech, tech.concepts[0], 0, 'FRESHER');
    expect(variant.content.vi).toBe('Các phase của event loop trong Node.js là gì? Hãy giải thích bằng một ví dụ đơn giản.');
    expect(variant.content.en).toBe('What is the Node.js event loop phases? Explain it with a simple example.');
  });

  it('khai niem khong nhac cong nghe thi van noi them "trong <cong nghe>"', () => {
    const tech = QUESTION_BANK_TECHS.find((t) => t.code === 'POSTGRESQL')!;
    const variant = buildVariant(tech, tech.concepts[3], 3, 'FRESHER');
    expect(variant.content.vi).toBe('Connection pooling trong PostgreSQL là gì? Hãy giải thích bằng một ví dụ đơn giản.');
  });

  it('khong cau nao (5 cong nghe x 10 khai niem x 3 cap) nhac ten cong nghe nhieu hon trong khai niem goc', () => {
    for (const tech of QUESTION_BANK_TECHS) {
      tech.concepts.forEach((concept, index) => {
        for (const tier of TIERS) {
          const { content } = buildVariant(tech, concept, index, tier);
          const allowedVi = Math.max(1, count(concept.vi, tech.labelVi));
          const allowedEn = Math.max(1, count(concept.en, tech.labelEn));
          expect(count(content.vi, tech.labelVi), `${tech.code} ${tier} #${index + 1}: ${content.vi}`).toBe(allowedVi);
          expect(count(content.en, tech.labelEn), `${tech.code} ${tier} #${index + 1}: ${content.en}`).toBe(allowedEn);
        }
      });
    }
  });

  it('withTech: chi noi them khi khai niem chua nhac cong nghe (khong phan biet hoa thuong)', () => {
    expect(withTech('xử lý backpressure với stream trong Node.js', 'Node.js', 'trong')).toBe('xử lý backpressure với stream trong Node.js');
    expect(withTech('rò bộ nhớ do event listener', 'Node.js', 'trong')).toBe('rò bộ nhớ do event listener trong Node.js');
    expect(withTech('running selenium tests headless', 'Selenium', 'in')).toBe('running selenium tests headless');
  });
});
