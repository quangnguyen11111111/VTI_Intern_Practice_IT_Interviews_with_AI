// Tác dụng: Kiểm thử bản nháp CV theo JD và điểm ước tính.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FitEngineInput, FitPolicyInput } from '../../src/services/fit/FitEngine';
import {
  buildInitialDraft,
  buildInserts,
  projectTailoredScore,
  sanitizeDraft,
  TailoredCvDraft,
} from '../../src/services/fit/TailoredCvService';
import { buildSkillPresence } from '../../src/services/fit/FitAssessmentService';

const POLICY: FitPolicyInput = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
};

const NAMES: Record<string, string> = { react: 'React', docker: 'Docker', redux: 'Redux', js: 'JavaScript' };
const skillName = (id: string) => NAMES[id] ?? null;
const skillTerms = (id: string) => (NAMES[id] ? [NAMES[id]] : []);

// React is in the CV but weakly shown (PARTIAL); Docker is not in the CV at all.
const engineInput: FitEngineInput = {
  cvSkills: [{ skillId: 'react', evidence: 'INFERRED', yearsUsed: 2, lastUsedYear: 2018, strength: 1 }],
  requirements: [
    { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 },
    { id: 'REQ-02', skillIds: ['docker'], necessity: 'MUST', minYears: null, weight: 1 },
  ],
  skillGraph: {},
  policy: POLICY,
  seniorityDelta: null,
  domainMatch: null,
  asOfYear: 2026,
};

const gapActions = [
  { requirementId: 'REQ-01', type: 'SURFACE' as const, targetSkillId: 'react' as any },
  { requirementId: 'REQ-02', type: 'CONFIRM' as const, targetSkillId: 'docker' as any },
];

function draftWith(bullets: string[], base?: TailoredCvDraft): TailoredCvDraft {
  const initial: TailoredCvDraft = base ?? {
    headline: 'Frontend Developer',
    summary: '',
    skills: ['React'],
    achievements: [],
    experiences: [{ title: 'Frontend Developer', subtitle: 'ACME', period: '2022 – nay', technologies: ['React'], bullets: [] }],
    projects: [{ title: 'Shop', subtitle: '', period: '', technologies: [], bullets: ['Trang bán hàng dùng React'] }],
    educations: [],
    certifications: [],
    languages: [],
  };
  return {
    ...initial,
    experiences: initial.experiences.map((e, i) => (i === 0 ? { ...e, bullets: [...e.bullets, ...bullets] } : e)),
  };
}

describe('projectTailoredScore — honest re-scoring of the draft', () => {
  const initial = draftWith([]);
  const project = (draft: TailoredCvDraft) => projectTailoredScore({ engineInput, gapActions, skillTerms, draft, initial });

  it('keeps the base score when the user has not written anything', () => {
    const p = project(initial);
    expect(p.score).toBe(p.baseScore);
    expect(p.appliedRequirementIds).toEqual([]);
  });

  it('exposes the STRONG band threshold of the policy as the target score (MATCH-2)', () => {
    expect(project(initial).targetScore).toBe(engineInput.policy.bands.STRONG);
  });

  it('raises the score when a new experience bullet names the SURFACE skill', () => {
    const p = project(draftWith(['Xây dựng dashboard bằng React, giảm 30% thời gian tải trang']));
    expect(p.appliedRequirementIds).toEqual(['REQ-01']);
    expect(p.score).toBeGreaterThan(p.baseScore);
  });

  it('does not count a bullet with unfilled [placeholders]', () => {
    expect(project(draftWith(['Sử dụng React để [mô tả việc bạn đã làm]'])).appliedRequirementIds).toEqual([]);
  });

  it('does not count a CONFIRM gap the user has not confirmed, even if they write it', () => {
    expect(project(draftWith(['Triển khai ứng dụng bằng Docker'])).appliedRequirementIds).toEqual([]);
  });

  it('does not count an original CV bullet (from extraction) as new evidence', () => {
    const fromCv = draftWith(['Xây dựng dashboard bằng React']);
    const p = projectTailoredScore({ engineInput, gapActions, skillTerms, draft: fromCv, initial: fromCv });
    expect(p.appliedRequirementIds).toEqual([]);
  });

  it('does not count text that was already in the generated draft', () => {
    // "Trang bán hàng dùng React" comes from the profile, not from the user.
    expect(project(initial).appliedRequirementIds).toEqual([]);
  });
});

describe('buildInitialDraft', () => {
  it('puts JD-matched skills first, uses the JD name for RENAME gaps and formats periods', () => {
    const draft = buildInitialDraft({
      cv: {
        skills: [{ skillId: 'js' }, { skillId: 'redux' }] as any,
        experiences: [{ title: 'Frontend Developer', company: 'ACME', fromYear: 2022, toYear: null, skillIds: ['redux'] }] as any,
        projects: [],
        educations: [{ degree: 'Kỹ sư', field: 'CNTT', graduationYear: 2021 }] as any,
        certifications: [],
        totalYears: 4,
        interviewInsights: null,
      },
      jd: { requirements: [{ id: 'REQ-01', necessity: 'MUST' }] } as any,
      gapActions: [{ requirementId: 'REQ-01', type: 'RENAME', targetSkillId: 'react' as any, matchedSkillId: 'redux' as any }],
      breakdown: [{ requirementId: 'REQ-01', matchedSkillId: 'redux', status: 'PARTIAL' }],
      skillName,
    });
    expect(draft.skills[0]).toBe('React (Redux)');
    expect(draft.skills).toContain('JavaScript');
    expect(draft.experiences[0]).toMatchObject({ subtitle: 'ACME', period: '2022 – nay', bullets: [] });
    expect(draft.educations).toEqual(['Kỹ sư – CNTT (2021)']);
    expect(draft.summary).toContain('4 năm kinh nghiệm');
  });

  it('fills experience bullets from the extracted CV lines, dropping the [REDACTED] mask and duplicates (MATCH-2 bước 3)', () => {
    const draft = buildInitialDraft({
      cv: {
        skills: [],
        experiences: [
          {
            title: 'Frontend Developer',
            company: '[REDACTED]',
            fromYear: 2022,
            toYear: null,
            skillIds: [],
            bullets: ['Xây dựng dashboard bằng React', 'Demo: [REDACTED]', 'xây dựng dashboard bằng react', '[REDACTED]'],
          },
        ] as any,
        projects: [],
        educations: [],
        certifications: [],
        totalYears: null,
        interviewInsights: null,
      },
      jd: { requirements: [] } as any,
      gapActions: [],
      breakdown: [],
      skillName,
    });
    expect(draft.experiences[0].bullets).toEqual(['Xây dựng dashboard bằng React', 'Demo:']);
  });
});

describe('buildInserts', () => {
  it('offers a fill-in bullet for SURFACE, an answer prompt for CONFIRM and skips LEARN', () => {
    const inserts = buildInserts({
      gapActions: [
        { requirementId: 'REQ-01', type: 'SURFACE', necessity: 'MUST', targetSkillId: 'react', matchedSkillId: 'react', locations: [{ kind: 'EXPERIENCE', index: 0, title: 'x' }], estimatedGain: 6 },
        { requirementId: 'REQ-02', type: 'CONFIRM', necessity: 'MUST', targetSkillId: 'docker', matchedSkillId: null, locations: [], estimatedGain: 8 },
        { requirementId: 'REQ-03', type: 'LEARN', necessity: 'NICE', targetSkillId: 'docker', matchedSkillId: null, locations: [], estimatedGain: 2 },
      ] as any,
      rewriteSuggestions: [],
      requirementLabel: (id) => `label ${id}`,
      skillName,
      draft: draftWith([]),
    });
    expect(inserts.map((i) => i.requirementId)).toEqual(['REQ-01', 'REQ-02']);
    expect(inserts[0].text).toContain('React');
    expect(inserts[0].placeholders.length).toBeGreaterThan(0);
    expect(inserts[0].target).toEqual({ kind: 'EXPERIENCE', index: 0 });
    expect(inserts[1].text).toBe('');
  });
});

describe('sanitizeDraft', () => {
  it('masks e-mail and phone numbers typed into the draft', () => {
    const clean = sanitizeDraft({ ...draftWith(['Liên hệ a.b@example.com hoặc 0912 345 678']), summary: 'mail me: x@y.io' });
    expect(clean.experiences[0].bullets[0]).not.toContain('example.com');
    expect(clean.experiences[0].bullets[0]).not.toContain('0912');
    expect(clean.summary).not.toContain('x@y.io');
  });
});

describe('buildSkillPresence (CV-R02 input)', () => {
  it('treats a skill tagged on an experience as used even if stored with source SKILL_SECTION', () => {
    const presence = buildSkillPresence({
      skills: [
        { skillId: 'java', source: 'SKILL_SECTION' },
        { skillId: 'git', source: 'SKILL_SECTION' },
      ] as any,
      experiences: [{ skillIds: ['java'] }] as any,
      projects: [],
    });
    expect(presence.get('java')).toEqual({ inSkillsSection: true, inExperienceOrProject: true });
    expect(presence.get('git')).toEqual({ inSkillsSection: true, inExperienceOrProject: false });
  });
});
