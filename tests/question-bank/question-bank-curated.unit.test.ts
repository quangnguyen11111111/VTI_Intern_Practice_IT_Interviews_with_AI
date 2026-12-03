// Tác dụng: Kiểm thử chất lượng dữ liệu ngân hàng câu hỏi biên soạn (C2): đủ 5 câu mỗi vị trí × cấp độ, ý chính
//   hợp lệ, alias không lặp từ của câu hỏi, đáp án mẫu trúng ý chính của chính nó, mã công nghệ/kỹ năng có thật.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CURATED_QUESTIONS, DISCOVERY_KEY_POINTS, DISCOVERY_QUESTIONS } from '../../src/seeds/question-bank-curated.data';
import { normalize } from '../../src/services/taxonomy/SkillNormalizer';
import { assessAnswer } from '../../src/services/conversation/AnswerAssessor';
import { toBankFollowUp } from '../../src/seeds/question-bank-curated.seed';

const seedCodes = (file: string) =>
  new Set([...readFileSync(join(__dirname, '../../src/seeds', file), 'utf8').matchAll(/code: '([A-Z0-9_]+)'/g)].map((m) => m[1]));
const SKILLS = seedCodes('skill-node.seed.ts');
const TECHS = seedCodes('technology.seed.ts');

const containsPhrase = (haystack: string, phrase: string) => ` ${normalize(haystack)} `.includes(` ${normalize(phrase)} `);

describe('Ngân hàng câu hỏi biên soạn (C2)', () => {
  it('45 câu, mã không trùng, đúng 5 câu cho mỗi vị trí × cấp độ', () => {
    expect(CURATED_QUESTIONS).toHaveLength(45);
    expect(new Set(CURATED_QUESTIONS.map((q) => q.code)).size).toBe(45);
    const groups = new Map<string, number>();
    for (const q of CURATED_QUESTIONS) groups.set(`${q.role}/${q.level}`, (groups.get(`${q.role}/${q.level}`) ?? 0) + 1);
    expect(groups.size).toBe(9);
    for (const [group, count] of groups) expect(count, group).toBe(5);
  });

  it('mã công nghệ và mã kỹ năng đều có trong seed', () => {
    for (const q of CURATED_QUESTIONS) {
      if (q.tech) expect(TECHS.has(q.tech), `${q.code} tech ${q.tech}`).toBe(true);
      expect(q.skills.length, q.code).toBeGreaterThan(0);
      for (const s of q.skills) expect(SKILLS.has(s), `${q.code} skill ${s}`).toBe(true);
    }
  });

  it('mỗi câu có ≥ 3 ý chính, tổng trọng số = 1, mỗi ý ≥ 3 alias đủ dài, 2 câu nối tiếp, đáp án mẫu song ngữ', () => {
    for (const q of CURATED_QUESTIONS) {
      expect(q.keyPoints.length, q.code).toBeGreaterThanOrEqual(3);
      const total = q.keyPoints.reduce((sum, kp) => sum + kp.weight, 0);
      expect(Math.abs(total - 1), `${q.code} tổng trọng số ${total}`).toBeLessThan(1e-9);
      for (const kp of q.keyPoints) {
        expect(kp.aliases.length, `${q.code} ${kp.en}`).toBeGreaterThanOrEqual(3);
        // normalize() bo so phien ban/ky tu dac biet ("409", "1=1" -> rong) va AnswerAssessor bo alias < 3 ky tu,
        // nen alias nhu vay khong bao gio khop: gom het de sua mot lan.
        const tooShort = kp.aliases.filter((a) => normalize(a).length < 3);
        expect(tooShort, `${q.code} alias qua ngan sau normalize`).toEqual([]);
      }
      expect(q.followUps).toHaveLength(2);
      expect(q.answer.en.length, q.code).toBeGreaterThan(150);
      expect(q.answer.vi.length, q.code).toBeGreaterThan(150);
    }
  });

  it('alias không trùng cụm từ đã có trong câu hỏi (lặp lại câu hỏi không được tính là trúng ý chính)', () => {
    const violations: string[] = [];
    for (const q of CURATED_QUESTIONS) {
      for (const kp of q.keyPoints) {
        for (const alias of kp.aliases) {
          if (containsPhrase(q.en, alias) || containsPhrase(q.vi, alias)) violations.push(`${q.code}: "${alias}"`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('câu mở đầu: mỗi ý chính còn ≥ 3 alias dùng được sau khi bỏ alias trùng chữ trong câu hỏi (H1)', () => {
    expect(DISCOVERY_QUESTIONS.length).toBeGreaterThanOrEqual(5);
    for (const q of DISCOVERY_QUESTIONS) {
      for (const kp of DISCOVERY_KEY_POINTS) {
        const usable = kp.aliases.filter((a) => normalize(a).length >= 3 && !containsPhrase(q.en, a) && !containsPhrase(q.vi, a));
        expect(usable.length, `${q.en} / ${kp.en}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('đáp án mẫu (vi và en) trúng ít nhất 2/3 ý chính của chính câu đó', () => {
    const weak: string[] = [];
    for (const q of CURATED_QUESTIONS) {
      for (const lang of ['vi', 'en'] as const) {
        const result = assessAnswer({
          answer: q.answer[lang],
          expectedKeyPoints: q.keyPoints.map((kp) => ({ label: { en: kp.en, vi: kp.vi }, weight: kp.weight, aliases: kp.aliases })),
          questionText: [q.en, q.vi], // nhu luc phong van that: tu co trong cau hoi khong duoc tinh (H1)
          questionType: q.type,
        });
        const hit = q.keyPoints.length - result.missingKeyPoints.length;
        if (hit < Math.ceil((q.keyPoints.length * 2) / 3)) weak.push(`${q.code} [${lang}] trúng ${hit}/${q.keyPoints.length}: thiếu ${result.missingKeyPoints.join(' | ')}`);
      }
    }
    expect(weak).toEqual([]);
  });

  // F-06 (30/11/2026): mỗi câu nối tiếp ghi rõ nhắm vào ý chính nào (1..số ý) hoặc là câu đào sâu (DEEPEN).
  it("mỗi câu nối tiếp có target hợp lệ; seed chuyển thành purpose + targetKeyPointId", () => {
    const bad: string[] = [];
    let gaps = 0;
    for (const q of CURATED_QUESTIONS) {
      for (const fu of q.followUps) {
        if (fu.target === "DEEPEN") continue;
        gaps += 1;
        if (!Number.isInteger(fu.target) || fu.target < 1 || fu.target > q.keyPoints.length) bad.push(`${q.code}: ${fu.target}`);
      }
    }
    expect(bad).toEqual([]);
    // Phần lớn câu nối tiếp dùng để hỏi lại ý còn thiếu; vẫn có câu đào sâu cho người trả lời tốt.
    expect(gaps).toBeGreaterThan(45);
    expect(CURATED_QUESTIONS.some((q) => q.followUps.some((fu) => fu.target === "DEEPEN"))).toBe(true);
    expect(toBankFollowUp({ en: "a", vi: "a", target: 2 }, 0)).toMatchObject({ purpose: "GAP", targetKeyPointId: "KP-2", whenCoverageBelow: 0.5 });
    expect(toBankFollowUp({ en: "a", vi: "a", target: "DEEPEN" }, 1)).toMatchObject({ purpose: "DEEPEN", targetKeyPointId: null, whenCoverageBelow: 0.3 });
  });
});
