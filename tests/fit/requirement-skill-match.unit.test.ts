// Tác dụng: Test FITAND-1: nhận dạng yêu cầu "và" / "hoặc" từ câu gốc JD (requirement-skill-match.ts) và cách FitEngine
//   chấm yêu cầu 'ALL' (trung bình từng kỹ năng, chỉ vào kỹ năng yếu nhất) so với 'ANY' (kỹ năng khớp tốt nhất).
import { describe, expect, it } from 'vitest';
import { requirementSkillMatch } from '../../src/services/fit/requirement-skill-match';
import { compute, FitEngineInput, FitPolicyInput } from '../../src/services/fit/FitEngine';

describe('requirementSkillMatch (FITAND-1)', () => {
  it.each([
    'Tối thiểu 1 năm kinh nghiệm với JavaScript và ReactJS',
    'Viết test với Jest và React Testing Library.',
    'Ưu tiên: TypeScript, Redux',
    'Nắm vững HTML/CSS, CI/CD',
    'Experience with Node.js and Express',
  ])('"%s" → ALL', (label) => {
    expect(requirementSkillMatch(label)).toBe('ALL');
  });

  it.each([
    'Kinh nghiệm quản lý trạng thái với Redux hoặc Zustand.',
    'Kinh nghiệm với MongoDB hoặc một hệ quản trị CSDL SQL.',
    'Thành thạo Selenium hoặc Cypress.',
    'Lập trình Java/Kotlin',
    'Thành thạo một framework: React, Vue, Angular',
    'Experience with Kafka or RabbitMQ',
    'At least one of AWS, GCP, Azure',
    'Biết ít nhất một ngôn ngữ backend',
  ])('"%s" → ANY', (label) => {
    expect(requirementSkillMatch(label)).toBe('ANY');
  });

  it('câu gốc rỗng (hồ sơ cũ) → ANY, giữ hành vi cũ', () => {
    expect(requirementSkillMatch('')).toBe('ANY');
    expect(requirementSkillMatch(null)).toBe('ANY');
  });
});

const POLICY: FitPolicyInput = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
};

// Ca FC02 thu nhỏ: JD "JavaScript và ReactJS", CV có JavaScript + Vue (Vue "liên quan" React).
function fc02(skillMatch: 'ANY' | 'ALL' | undefined): FitEngineInput {
  return {
    cvSkills: [
      { skillId: 'js', evidence: 'EXPLICIT', yearsUsed: 2, lastUsedYear: 2026, strength: 1 },
      { skillId: 'vue', evidence: 'EXPLICIT', yearsUsed: 2, lastUsedYear: 2026, strength: 1 },
    ],
    requirements: [{ id: 'R1', skillIds: ['js', 'react'], necessity: 'MUST', minYears: 1, weight: 1, skillMatch }],
    skillGraph: { js: { ancestors: [], relatedIds: [] }, vue: { ancestors: [], relatedIds: ['react'] }, react: { ancestors: [], relatedIds: ['vue'] } },
    policy: POLICY,
    seniorityDelta: null,
    domainMatch: null,
    asOfYear: 2026,
  };
}

describe('FitEngine với yêu cầu ALL (FITAND-1)', () => {
  it('ANY (và mặc định): có JavaScript là MET dù thiếu React (hành vi cũ)', () => {
    for (const mode of ['ANY', undefined] as const) {
      const item = compute(fc02(mode)).breakdown[0];
      expect(item.status).toBe('MET');
      expect(item.matchStrength).toBeCloseTo(1, 5);
      expect(item.targetSkillId).toBeUndefined();
    }
  });

  it('ALL: trung bình JavaScript (1) và React qua Vue (0,45) → PARTIAL, chỉ vào React', () => {
    const item = compute(fc02('ALL')).breakdown[0];
    expect(item.matchStrength).toBeCloseTo((1 + 0.45) / 2, 5);
    expect(item.status).toBe('PARTIAL');
    expect(item.targetSkillId).toBe('react');
    expect(item.matchedSkillId).toBe('vue');
    expect(item.matchVia).toBe('RELATED');
  });

  it('ALL: thiếu hẳn một kỹ năng → trung bình 0,5, lý do NOT_FOUND, không phải blocker (vẫn có bằng chứng)', () => {
    const input = fc02('ALL');
    input.cvSkills = input.cvSkills.filter((s) => s.skillId === 'js');
    const result = compute(input);
    expect(result.breakdown[0].matchStrength).toBeCloseTo(0.5, 5);
    expect(result.breakdown[0].reasonCode).toBe('NOT_FOUND');
    expect(result.breakdown[0].targetSkillId).toBe('react');
    expect(result.hasBlocker).toBe(false);
  });

  it('kỹ năng mềm tuỳ chọn chỉ làm TĂNG điểm: thiếu không bị trừ, bằng chứng yếu không kéo xuống', () => {
    const input = fc02('ALL');
    input.requirements[0].skillIds = ['js'];
    input.requirements[0].optionalSkillIds = ['mentoring'];
    // "Git trong làm việc nhóm": CV có Git, không ghi Teamwork → như chỉ đòi Git.
    expect(compute(input).breakdown[0].matchStrength).toBeCloseTo(1, 5);

    // Bằng chứng mentoring yếu (m ≈ 0,2): trung bình có nó (≈ 0,6) thấp hơn không có (1) → bỏ qua, vẫn 1.
    input.cvSkills.push({ skillId: 'mentoring', evidence: 'INFERRED', yearsUsed: null, lastUsedYear: null, strength: 0 });
    expect(compute(input).breakdown[0].matchStrength).toBeCloseTo(1, 5);
  });

  it('kỹ năng mềm tuỳ chọn được cộng khi kỹ năng kỹ thuật thiếu ("mentoring, code review", CV chỉ có mentoring)', () => {
    const input = fc02('ALL');
    input.requirements[0].skillIds = ['code_review'];
    input.requirements[0].optionalSkillIds = ['mentoring'];
    expect(compute(input).breakdown[0].matchStrength).toBe(0);

    input.cvSkills.push({ skillId: 'mentoring', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: 2026, strength: 1 });
    const item = compute(input).breakdown[0];
    expect(item.matchStrength).toBeCloseTo(0.5, 5);
    expect(item.targetSkillId).toBe('code_review');
  });

  it('ALL một kỹ năng thì giống ANY', () => {
    const input = fc02('ALL');
    input.requirements[0].skillIds = ['js'];
    const item = compute(input).breakdown[0];
    expect(item.matchStrength).toBeCloseTo(1, 5);
    expect(item.targetSkillId).toBeUndefined();
  });
});
