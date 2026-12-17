// Tác dụng: Kiểm thử các thao tác sửa bản nháp CV theo JD.
import { describe, expect, it } from 'vitest';
import { findPlaceholders, insertBullet } from './draftOps';
import type { TailoredCvDraft } from '../../types/intake';

// Chuyển từ fitSummary.test.ts (đã xoá ở MATCH-2).
describe('insertBullet / findPlaceholders', () => {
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
