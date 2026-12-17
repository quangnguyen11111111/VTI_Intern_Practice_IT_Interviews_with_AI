// Tác dụng: Kiểm thử hàm tóm tắt báo cáo độ phù hợp.
import { describe, expect, it } from 'vitest';
import { buildFitSummary, filterRows } from './fitSummary';
import { findPlaceholders, insertBullet } from '../TailoredCv/draftOps';
import type { FitAssessment, JobRequirementProfile, TailoredCvDraft } from '../../types/intake';

const jobProfile = {
  requirements: [
    { id: 'REQ-01', rawLabel: 'Java/Spring Boot', necessity: 'MUST' },
    { id: 'REQ-02', rawLabel: 'PostgreSQL', necessity: 'MUST' },
    { id: 'REQ-03', rawLabel: 'AWS', necessity: 'MUST' },
    { id: 'REQ-04', rawLabel: 'Làm việc nhóm', necessity: 'MUST' },
    { id: 'REQ-05', rawLabel: 'Docker', necessity: 'NICE' },
  ],
} as unknown as JobRequirementProfile;

const item = (requirementId: string, status: string) => ({ requirementId, status, matchedSkillId: null });
const action = (requirementId: string, type: string, estimatedGain: number, necessity = 'MUST') => ({
  requirementId,
  type,
  necessity,
  estimatedGain,
});

const assessment = {
  _id: 'a1',
  breakdown: [
    item('REQ-01', 'MET'),
    item('REQ-02', 'PARTIAL'),
    item('REQ-03', 'MISSING'),
    item('REQ-04', 'UNVERIFIABLE'),
    item('REQ-05', 'WEAK_EVIDENCE'),
  ],
  gapActions: [
    action('REQ-02', 'SURFACE', 3),
    action('REQ-02', 'QUANTIFY', 0),
    action('REQ-03', 'CONFIRM', 6),
    action('REQ-05', 'LEARN', 2, 'NICE'),
  ],
} as unknown as FitAssessment;

describe('buildFitSummary', () => {
  const summary = buildFitSummary(assessment, jobProfile);

  it('separates "CV does not show it" from "really missing" and leaves soft skills to the interview', () => {
    expect(summary.counts).toEqual({ MET: 1, NOT_SHOWN: 2, MISSING: 1, INTERVIEW_CHECK: 1 });
    expect(summary.must).toMatchObject({ MET: 1, NOT_SHOWN: 1, MISSING: 1, verifiable: 3 });
  });

  it('writes a verdict consistent with the counts (no "Khá phù hợp" vs "1/5" contradiction)', () => {
    expect(summary.verdict).toContain('1/3 yêu cầu bắt buộc');
    expect(summary.verdict).toContain('sửa được ngay');
    expect(summary.verdict).toContain('còn thiếu');
  });

  it('gives each row its best CV action (fixable beats zero-gain and LEARN) and counts fixable requirements', () => {
    const actionOf = (id: string) => summary.rows.find((r) => r.requirement.id === id)?.action;
    expect(actionOf('REQ-02')?.type).toBe('SURFACE');
    expect(actionOf('REQ-03')?.type).toBe('CONFIRM');
    expect(actionOf('REQ-05')?.type).toBe('LEARN');
    expect(actionOf('REQ-01')).toBeNull();
    expect(summary.fixableCount).toBe(2);
    expect(summary.bestGain).toBe(6);
  });

  it('puts items to fix before met ones within the same necessity, and filters by group', () => {
    expect(summary.rows.map((r) => r.requirement.id)).toEqual(['REQ-02', 'REQ-03', 'REQ-04', 'REQ-01', 'REQ-05']);
    expect(filterRows(summary.rows, 'NOT_SHOWN').map((r) => r.requirement.id)).toEqual(['REQ-02', 'REQ-05']);
    expect(filterRows(summary.rows, 'ALL')).toHaveLength(5);
  });
});

describe('draftOps', () => {
  const draft: TailoredCvDraft = {
    headline: '',
    summary: '',
    skills: [],
    achievements: [],
    experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets: ['a'] }],
    projects: [],
    educations: [],
    certifications: [],
    languages: [],
  };

  it('inserts a bullet into the target entry and reports unfilled placeholders', () => {
    const next = insertBullet(draft, { kind: 'EXPERIENCE', index: 0 }, 'Dùng React để [mô tả]');
    expect(next.experiences[0].bullets).toEqual(['a', 'Dùng React để [mô tả]']);
    expect(findPlaceholders(next)).toEqual(['[mô tả]']);
    expect(draft.experiences[0].bullets).toEqual(['a']);
  });
});
