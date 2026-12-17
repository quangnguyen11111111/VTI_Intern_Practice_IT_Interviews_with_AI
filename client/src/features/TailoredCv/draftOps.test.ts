// Tác dụng: Kiểm thử các thao tác sửa bản nháp CV theo JD.
import { describe, expect, it } from 'vitest';
import { buildAddedMatcher, findPlaceholders, insertBullet } from './draftOps';
import type { TailoredCvDraft } from '../../types/intake';

describe('buildAddedMatcher', () => {
  it('khop dung cau da them', () => {
    const isAdded = buildAddedMatcher(['Xây dựng REST API bằng Node.js']);
    expect(isAdded('  Xây dựng REST API bằng Node.js ')).toBe(true);
    expect(isAdded('Viết unit test')).toBe(false);
    expect(isAdded('')).toBe(false);
  });

  it('van khop sau khi nguoi dung dien vao cho [placeholder]', () => {
    const isAdded = buildAddedMatcher(['Giảm [X]% thời gian phản hồi API (v1.2)']);
    expect(isAdded('Giảm [X]% thời gian phản hồi API (v1.2)')).toBe(true);
    expect(isAdded('Giảm 30% thời gian phản hồi API (v1.2)')).toBe(true);
    expect(isAdded('Giảm thời gian phản hồi API')).toBe(false);
  });

  it('khong co cau nao thi khong to mau', () => {
    expect(buildAddedMatcher([])('bất kỳ')).toBe(false);
  });
});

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
