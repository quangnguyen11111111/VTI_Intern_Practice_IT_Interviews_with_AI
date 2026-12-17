// Tác dụng: Kiểm thử các thao tác sửa bản nháp CV theo JD.
import { describe, expect, it } from 'vitest';
import { findPlaceholders } from './draftOps';
import type { TailoredCvDraft } from '../../types/intake';

// Chuyển từ fitSummary.test.ts (đã xoá ở MATCH-2).
describe('findPlaceholders', () => {
  const draft: TailoredCvDraft = {
    headline: '',
    summary: '',
    skills: [],
    achievements: [],
    experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets: ['a', 'Dùng React để [mô tả]', 'Email [REDACTED]'] }],
    projects: [],
    educations: [],
    certifications: [],
    languages: [],
  };

  it('reports unfilled placeholders, not the [REDACTED] contact mask', () => {
    expect(findPlaceholders(draft)).toEqual(['[mô tả]']);
  });
});
