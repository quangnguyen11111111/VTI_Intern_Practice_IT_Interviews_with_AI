// Tác dụng: Kiểm thử hàm thuần của người phán từng yêu cầu (FITJ-3): dựng mục CV, kiểm câu trích, trung vị các lần gọi,
//   FitEngine nhận phán quyết (m theo mức, luật chỉ liệt kê, blocker) và phép "nếu sửa" bỏ phán quyết cũ.
import { describe, expect, it } from 'vitest';
import { compute, FitEngineInput, FitPolicyInput, JUDGE_LEVEL_MATCH } from '../../src/services/fit/FitEngine';
import { withRequirementFixed } from '../../src/services/fit/GapClassifier';
import {
  applyJudgments,
  checkVerdict,
  combineJudgeRuns,
  locateQuote,
  renderCvForJudge,
} from '../../src/services/fit/requirement-judgment';
import type { FitJudgeVerdict } from '../../src/services/ai/fit-judge-prompt';

const POLICY: FitPolicyInput = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
};

const NAMES: Record<string, string> = { react: 'ReactJS', redux: 'Redux', vue: 'Vue.js', git: 'Git' };
const nameOf = (id: string) => NAMES[id] ?? null;

const cv = () =>
  ({
    totalYears: 2,
    skills: [
      { skillId: 'vue', source: 'EXPERIENCE', evidence: 'EXPLICIT' },
      { skillId: 'redux', source: 'SKILL_SECTION', evidence: 'EXPLICIT' },
      { skillId: 'git', source: 'SKILL_SECTION', evidence: 'EXPLICIT' },
    ],
    experiences: [
      {
        title: 'Frontend Developer',
        company: 'Công ty ABC',
        fromYear: 2024,
        toYear: null,
        skillIds: ['vue'],
        bullets: ['Xây dựng trang quản trị đơn hàng bằng Vue.js 3 và Pinia', 'Email: an@example.com'],
      },
    ],
    projects: [{ title: 'Ứng dụng ghi chú', summary: 'Dự án cá nhân dùng ReactJS', skillIds: ['react'], role: null }],
    educations: [{ degree: 'Kỹ sư', field: 'CNTT', graduationYear: 2024 }],
    certifications: [],
    unmappedTerms: ['Pinia'],
    interviewInsights: {
      currentTitle: 'Frontend Developer',
      summary: 'AI nhận xét: ứng viên rất mạnh',
      strengths: ['Rất giỏi React'],
      gapsToVerify: ['Chưa rõ Redux'],
      businessDomains: ['thương mại điện tử'],
      keyAchievements: [],
      projectHighlights: [],
      languages: [{ language: 'Tiếng Anh', level: 'TOEIC 750' }],
    },
  }) as any;

const verdict = (id: string, level: FitJudgeVerdict['level'], quotes: string[] = [], reason = 'lý do'): FitJudgeVerdict => ({
  id,
  level,
  quotes,
  reason,
});

describe('renderCvForJudge', () => {
  const sections = renderCvForJudge(cv(), nameOf);
  const text = JSON.stringify(sections);

  it('chỉ gửi điều CV ghi: không gửi tóm tắt / điểm mạnh / chỗ cần kiểm do AI bóc tách tự viết', () => {
    expect(text).not.toContain('AI nhận xét');
    expect(text).not.toContain('Rất giỏi React');
    expect(text).not.toContain('Chưa rõ Redux');
  });

  it('mục Kỹ năng chỉ gồm kỹ năng ở mục Kỹ năng của CV; kinh nghiệm có mốc năm ("nay" khi chưa nghỉ) và gạch đầu dòng', () => {
    const skills = sections.find((s) => s.kind === 'SKILLS')!;
    expect(skills.lines[0]).toBe('Redux, Git');
    expect(skills.lines[1]).toBe('Khác: Pinia');
    const exp = sections.find((s) => s.kind === 'EXPERIENCE')!;
    expect(exp.lines[0]).toBe('Frontend Developer — Công ty ABC (2024–nay)');
    expect(exp.lines).toContain('Xây dựng trang quản trị đơn hàng bằng Vue.js 3 và Pinia');
    expect(exp.lines).toContain('Công nghệ dùng: Vue.js');
  });

  it('che dòng liên hệ trước khi gửi AI', () => {
    expect(text).not.toContain('an@example.com');
  });
});

describe('locateQuote / checkVerdict', () => {
  const sections = renderCvForJudge(cv(), nameOf);

  it('nhận câu trích nguyên văn, không phân biệt hoa thường / khoảng trắng / ngoặc kép, và câu có "..."', () => {
    expect(locateQuote(sections, '"xây dựng   trang quản trị đơn hàng bằng VUE.JS 3"')?.kind).toBe('EXPERIENCE');
    expect(locateQuote(sections, 'Xây dựng trang quản trị ... Pinia')?.kind).toBe('EXPERIENCE');
  });

  it('câu trích bịa → null; câu có ở cả mục Kỹ năng lẫn nơi khác → lấy nơi khác', () => {
    expect(locateQuote(sections, 'Dẫn dắt nhóm 5 người phát triển ReactJS')).toBeNull();
    expect(locateQuote(sections, 'Pinia')?.kind).toBe('EXPERIENCE');
    expect(locateQuote(sections, 'Redux')?.kind).toBe('SKILLS');
  });

  it('mức có bằng chứng mà không có câu trích thật → bỏ; KHONG_XET → bỏ; KHONG_CO không cần câu trích', () => {
    expect(checkVerdict(verdict('R1', 'DU', ['Dẫn dắt nhóm 5 người']), sections)).toBeNull();
    expect(checkVerdict(verdict('R1', 'KHONG_XET'), sections)).toBeNull();
    expect(checkVerdict(verdict('R1', 'KHONG_CO', ['bất kỳ']), sections)).toMatchObject({ level: 'KHONG_CO', quotes: [] });
  });
});

describe('combineJudgeRuns', () => {
  const sections = renderCvForJudge(cv(), nameOf);
  const vueQuote = 'Xây dựng trang quản trị đơn hàng bằng Vue.js 3 và Pinia';

  it('trung vị 3 lần gọi; số phiếu chẵn lấy mức thấp hơn; ít hơn 2 phiếu hợp lệ → không phán (dùng công thức)', () => {
    const runs = [
      [verdict('R1', 'DU', [vueQuote]), verdict('R2', 'CHUYEN_DOI', [vueQuote]), verdict('R3', 'DU', [vueQuote])],
      [verdict('R1', 'MOT_PHAN', [vueQuote]), verdict('R2', 'DU', [vueQuote]), verdict('R3', 'DU', ['câu bịa'])],
      [verdict('R1', 'KHONG_CO'), verdict('R2', 'KHONG_XET'), verdict('R3', 'KHONG_XET')],
    ];
    const result = combineJudgeRuns(runs, sections, ['R1', 'R2', 'R3']);
    expect(result.find((j) => j.requirementId === 'R1')).toMatchObject({ level: 'MOT_PHAN', votes: ['DU', 'MOT_PHAN', 'KHONG_CO'] });
    expect(result.find((j) => j.requirementId === 'R2')).toMatchObject({ level: 'CHUYEN_DOI', quote: vueQuote });
    expect(result.find((j) => j.requirementId === 'R3')).toBeUndefined();
  });

  it('mọi câu trích của mức trung vị chỉ ở mục Kỹ năng → listedOnly', () => {
    const runs = [[verdict('R1', 'MOT_PHAN', ['Redux, Git'])], [verdict('R1', 'MOT_PHAN', ['Redux'])]];
    expect(combineJudgeRuns(runs, sections, ['R1'])[0]).toMatchObject({ level: 'MOT_PHAN', listedOnly: true });
  });
});

describe('FitEngine nhận phán quyết (FITJ-3)', () => {
  const input = (overrides: Partial<FitEngineInput> = {}): FitEngineInput => ({
    cvSkills: [{ skillId: 'vue', evidence: 'EXPLICIT', yearsUsed: 2, lastUsedYear: 2026, strength: 1 }],
    requirements: [
      { id: 'R1', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 },
      { id: 'R2', skillIds: [], necessity: 'MUST', minYears: null, weight: 1, presetMatch: null, presetReasonCode: 'UNMAPPED_SKILL' },
    ],
    skillGraph: { vue: { ancestors: [], relatedIds: ['react'] }, react: { ancestors: [], relatedIds: ['vue'] } },
    policy: POLICY,
    seniorityDelta: null,
    domainMatch: null,
    asOfYear: 2026,
    ...overrides,
  });

  it('không có phán quyết: kết quả y như công thức (FIT-v2.8)', () => {
    const plain = compute(input());
    expect(compute(applyJudgments(input(), []))).toEqual(plain);
    expect(plain.breakdown[1].status).toBe('UNVERIFIABLE');
  });

  it('m theo mức; giữ kỹ năng khớp / matchVia của công thức; yêu cầu UNVERIFIABLE có phán quyết thì được chấm', () => {
    const judged = applyJudgments(input(), [
      { requirementId: 'R1', level: 'CHUYEN_DOI', listedOnly: false },
      { requirementId: 'R2', level: 'DU', listedOnly: false },
    ]);
    const result = compute(judged);
    expect(result.breakdown[0]).toMatchObject({
      matchStrength: JUDGE_LEVEL_MATCH.CHUYEN_DOI,
      matchVia: 'RELATED',
      matchedSkillId: 'vue',
      reasonCode: 'RELATED_ONLY',
      judgeLevel: 'CHUYEN_DOI',
    });
    expect(result.breakdown[1]).toMatchObject({ status: 'MET', matchStrength: 1, judgeLevel: 'DU' });
    expect(result.mustCoverage).toBeCloseTo((0.45 + 1) / 2, 5);
  });

  it('KHONG_CO ở MUST nặng → blocker; chỉ liệt kê → tối đa WEAK_EVIDENCE và vẫn là blocker (F-05)', () => {
    const missing = compute(applyJudgments(input(), [{ requirementId: 'R1', level: 'KHONG_CO', listedOnly: false }]));
    expect(missing.breakdown[0]).toMatchObject({ status: 'MISSING', reasonCode: 'NOT_FOUND' });
    expect(missing.hasBlocker).toBe(true);
    const listed = compute(applyJudgments(input(), [{ requirementId: 'R1', level: 'DU', listedOnly: true }]));
    expect(listed.breakdown[0]).toMatchObject({ status: 'WEAK_EVIDENCE', reasonCode: 'LISTED_ONLY', matchStrength: 0.49 });
    expect(listed.hasBlocker).toBe(true);
  });

  it('phép "nếu sửa yêu cầu này" bỏ phán quyết của đúng yêu cầu đó, giữ phán quyết các yêu cầu khác', () => {
    const judged = applyJudgments(input(), [
      { requirementId: 'R1', level: 'KHONG_CO', listedOnly: false },
      { requirementId: 'R2', level: 'MOT_PHAN', listedOnly: false },
    ]);
    const fixed = compute(withRequirementFixed(judged, 'R1', 'react'));
    expect(fixed.breakdown[0]).toMatchObject({ status: 'MET', matchVia: 'EXACT' });
    expect(fixed.breakdown[0].judgeLevel).toBeUndefined();
    expect(fixed.breakdown[1]).toMatchObject({ judgeLevel: 'MOT_PHAN', matchStrength: JUDGE_LEVEL_MATCH.MOT_PHAN });
    expect(fixed.score).toBeGreaterThan(compute(judged).score);
  });
});
