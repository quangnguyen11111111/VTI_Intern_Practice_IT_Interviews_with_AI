// Tác dụng: Kiểm thử 11 luật kiểm tra chất lượng CV.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { CvQualityLinter } from '../../src/services/fit/CvQualityLinter';
import { CvLintInput, JdLintInput } from '../../src/services/fit/rules';

const ALL_RULES = [
  'CV-R01', 'CV-R02', 'CV-R03', 'CV-R04', 'CV-R05',
  'CV-R06', 'CV-R07', 'CV-R08', 'CV-R09', 'CV-R10', 'CV-R11',
];

function baseCv(overrides: Partial<CvLintInput> = {}): CvLintInput {
  return {
    hasSkillsSection: true,
    skills: [],
    bulletLines: [],
    experiences: [],
    hasGithubOrPortfolioLink: true,
    hasTextLayer: true,
    pageCount: null,
    totalYears: null,
    isDeveloperRole: true,
    ...overrides,
  };
}

const linter = new CvQualityLinter();

describe('CvQualityLinter', () => {
  it('CV-R01: flags a missing Skills section (positive) and stays silent when present (negative)', () => {
    const positive = linter.lint(baseCv({ hasSkillsSection: false }), null, ALL_RULES);
    const negative = linter.lint(baseCv({ hasSkillsSection: true }), null, ALL_RULES);
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R01');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R01');
  });

  it('CV-R02: flags a skill only listed in Skills (positive) vs also demonstrated (negative)', () => {
    const positive = linter.lint(
      baseCv({
        skills: [{ skillId: 's1', label: 'React', inSkillsSection: true, inExperienceOrProject: false, yearsUsed: null }],
      }),
      null,
      ALL_RULES
    );
    const negative = linter.lint(
      baseCv({
        skills: [{ skillId: 's1', label: 'React', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null }],
      }),
      null,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R02');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R02');
  });

  it('CV-R03: flags under-quantified bullets (positive) vs well-quantified bullets (negative)', () => {
    const positive = linter.lint(
      baseCv({ bulletLines: ['Improved the system', 'Helped the team', 'Wrote some code', 'Did a thing'] }),
      null,
      ALL_RULES
    );
    const negative = linter.lint(
      baseCv({
        bulletLines: [
          'Giảm thời gian phản hồi API từ 800ms xuống 120ms',
          'Tăng 20% tỉ lệ chuyển đổi',
          'Phục vụ 10000 users mỗi ngày',
        ],
      }),
      null,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R03');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R03');
  });

  it('CV-R04: flags a MUST skill demonstrated but missing from Skills (positive) vs present (negative)', () => {
    const jd: JdLintInput = { requirements: [{ skillId: 's1', label: 'React', necessity: 'MUST', minYears: null }] };
    const positive = linter.lint(
      baseCv({
        skills: [{ skillId: 's1', label: 'React', inSkillsSection: false, inExperienceOrProject: true, yearsUsed: null }],
      }),
      jd,
      ALL_RULES
    );
    const negative = linter.lint(
      baseCv({
        skills: [{ skillId: 's1', label: 'React', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null }],
      }),
      jd,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R04');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R04');
  });

  it('CV-R05: flags a spelling mismatch with the JD (positive) vs identical wording (negative)', () => {
    const jd: JdLintInput = { requirements: [{ skillId: 's1', label: 'ReactJS', necessity: 'MUST', minYears: null }] };
    const positive = linter.lint(
      baseCv({ skills: [{ skillId: 's1', label: 'React.js', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null }] }),
      jd,
      ALL_RULES
    );
    const negative = linter.lint(
      baseCv({ skills: [{ skillId: 's1', label: 'ReactJS', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null }] }),
      jd,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R05');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R05');
  });

  it('CV-R06: flags a >12 month gap (positive) vs continuous experience (negative)', () => {
    const positive = linter.lint(
      baseCv({ experiences: [{ fromYear: 2018, toYear: 2019 }, { fromYear: 2021, toYear: 2022 }] }),
      null,
      ALL_RULES
    );
    const negative = linter.lint(
      baseCv({ experiences: [{ fromYear: 2018, toYear: 2019 }, { fromYear: 2019, toYear: 2022 }] }),
      null,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R06');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R06');
  });

  it('CV-R07: flags a developer CV without a portfolio link (positive) vs with one (negative)', () => {
    const positive = linter.lint(baseCv({ isDeveloperRole: true, hasGithubOrPortfolioLink: false }), null, ALL_RULES);
    const negative = linter.lint(baseCv({ isDeveloperRole: true, hasGithubOrPortfolioLink: true }), null, ALL_RULES);
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R07');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R07');
  });

  it('CV-R08: flags a missing text layer (positive) vs present text layer (negative)', () => {
    const positive = linter.lint(baseCv({ hasTextLayer: false }), null, ALL_RULES);
    const negative = linter.lint(baseCv({ hasTextLayer: true }), null, ALL_RULES);
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R08');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R08');
  });

  it('CV-R09: flags a required-years skill with no stated years (positive) vs stated years (negative)', () => {
    const jd: JdLintInput = { requirements: [{ skillId: 's1', label: 'React', necessity: 'MUST', minYears: 3 }] };
    const positive = linter.lint(
      baseCv({ skills: [{ skillId: 's1', label: 'React', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null }] }),
      jd,
      ALL_RULES
    );
    const negative = linter.lint(
      baseCv({ skills: [{ skillId: 's1', label: 'React', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: 3 }] }),
      jd,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R09');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R09');
  });

  it('CV-R10: flags a long CV with little experience (positive) vs a senior CV (negative)', () => {
    const positive = linter.lint(baseCv({ pageCount: 3, totalYears: 1 }), null, ALL_RULES);
    const negative = linter.lint(baseCv({ pageCount: 3, totalYears: 5 }), null, ALL_RULES);
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R10');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R10');
  });

  it('CV-R11: flags >60% missing MUST-haves (positive) vs mostly covered (negative)', () => {
    const jd: JdLintInput = {
      requirements: [
        { skillId: 's1', label: 'React', necessity: 'MUST', minYears: null },
        { skillId: 's2', label: 'Node', necessity: 'MUST', minYears: null },
        { skillId: 's3', label: 'Docker', necessity: 'MUST', minYears: null },
      ],
    };
    const positive = linter.lint(baseCv({ skills: [] }), jd, ALL_RULES);
    const negative = linter.lint(
      baseCv({
        skills: [
          { skillId: 's1', label: 'React', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null },
          { skillId: 's2', label: 'Node', inSkillsSection: true, inExperienceOrProject: true, yearsUsed: null },
        ],
      }),
      jd,
      ALL_RULES
    );
    expect(positive.findings.map((f) => f.ruleId)).toContain('CV-R11');
    expect(negative.findings.map((f) => f.ruleId)).not.toContain('CV-R11');
  });

  it('computes cvQuality.score as 100 minus per-severity penalties, floored at 0', () => {
    const result = linter.lint(baseCv({ hasSkillsSection: false, hasTextLayer: false }), null, ALL_RULES);
    expect(result.score).toBe(100 - 15 - 15);
  });

  it('only enabled rules run', () => {
    const result = linter.lint(baseCv({ hasSkillsSection: false }), null, ['CV-R08']);
    expect(result.findings).toHaveLength(0);
  });
});

describe('CvQualityLinter — unknown rule ids', () => {
  it('silently skips a ruleId that has no matching rule instead of throwing', () => {
    const result = linter.lint(baseCv({ hasSkillsSection: false }), null, ['NOT-A-REAL-RULE']);
    expect(result.findings).toEqual([]);
    expect(result.score).toBe(100);
  });
});

describe('CvQualityLinter — rule-level edge branches', () => {
  it('CV-R05: skips a JD requirement that has no mapped skillId (non-technical requirement)', () => {
    const jd: JdLintInput = { requirements: [{ skillId: null, label: 'Communication skills', necessity: 'NICE', minYears: null }] };
    const result = linter.lint(baseCv({ skills: [] }), jd, ALL_RULES);
    expect(result.findings.map((f) => f.ruleId)).not.toContain('CV-R05');
  });

  it('CV-R11: stays silent when the JD has MUST requirements but none are mapped to a skillId', () => {
    const jd: JdLintInput = { requirements: [{ skillId: null, label: 'Communication skills', necessity: 'MUST', minYears: null }] };
    const result = linter.lint(baseCv({ skills: [] }), jd, ALL_RULES);
    expect(result.findings.map((f) => f.ruleId)).not.toContain('CV-R11');
  });
});
