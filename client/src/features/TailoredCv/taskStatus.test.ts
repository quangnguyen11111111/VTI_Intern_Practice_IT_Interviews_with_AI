// Tác dụng: Kiểm thử trạng thái từng việc "Thêm vào CV" (đã tính điểm / không cộng điểm / chưa điền / đang lưu / chưa làm).
import { describe, expect, it } from 'vitest';
import { isDoneStatus, taskStatus } from './taskStatus';
import type { TailoredCvDraft, TailoredCvInsert } from '../../types/intake';

const draftWith = (bullets: string[]): TailoredCvDraft => ({
  headline: '',
  summary: '',
  skills: [],
  achievements: [],
  experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets }],
  projects: [],
  educations: [],
  certifications: [],
  languages: [],
});
const insert = (
  actionType: TailoredCvInsert['actionType'],
  estimatedGain: number,
  skillName: string | null = 'Docker',
  text = 'Dùng Docker để [mô tả]'
) =>
  ({
    requirementId: 'R1',
    text,
    placeholders: (text.match(/\[[^\]]+\]/g) ?? []) as string[],
    requirementLabel: 'Docker / container',
    actionType,
    estimatedGain,
    skillName,
    target: { kind: 'EXPERIENCE', index: 0 },
  }) as unknown as TailoredCvInsert;
const ctx = (bullets: string[], over: Partial<{ applied: boolean; saving: boolean; inserted: boolean }> = {}) => ({
  draft: draftWith(bullets),
  appliedIds: new Set(over.applied ? ['R1'] : []),
  saving: over.saving ?? false,
  inserted: over.inserted ?? false,
});

describe('taskStatus', () => {
  it('trusts the server score first', () => {
    expect(taskStatus(insert('SURFACE', 4), ctx(['Dùng Docker'], { applied: true }))).toBe('SCORED');
  });

  it('explains that an inserted sentence with [..] blanks does not count (same rule as the server)', () => {
    expect(taskStatus(insert('SURFACE', 4), ctx(['Dùng Docker để [mô tả]'], { inserted: true, saving: true }))).toBe('NEEDS_FILL');
    // Sau khi tải lại trang (không còn cờ "vừa thêm") vẫn nhận ra câu chưa điền.
    expect(taskStatus(insert('SURFACE', 4), ctx(['Dùng Docker để [mô tả]']))).toBe('NEEDS_FILL');
    // [REDACTED] là chỗ server đã che thông tin liên hệ, không phải chỗ trống.
    expect(taskStatus(insert('SURFACE', 4, 'Docker', 'Liên hệ [REDACTED]'), ctx(['Liên hệ [REDACTED]']))).toBe('TODO');
  });

  it('does not blame another task for the [..] blank of a sentence in the same entry (regression)', () => {
    const other = insert('SURFACE', 5, 'Kafka', 'Dùng Kafka để [mô tả]');
    expect(taskStatus(other, ctx(['Dùng Docker để [mô tả]']))).toBe('TODO');
  });

  it('shows "checking" for a scorable item while the draft is being saved, never ticks it by itself', () => {
    expect(taskStatus(insert('SURFACE', 4), ctx(['Dùng Docker'], { inserted: true, saving: true }))).toBe('CHECKING');
    expect(taskStatus(insert('SURFACE', 4), ctx(['Dùng Docker'], { inserted: true }))).toBe('TODO');
  });

  it('marks QUANTIFY done when the target entry has a real number (names like EC2 do not count)', () => {
    expect(taskStatus(insert('QUANTIFY', 0), ctx(['Chạy trên EC2']))).toBe('TODO');
    expect(taskStatus(insert('QUANTIFY', 0), ctx(['Giảm 30% thời gian build']))).toBe('DONE_UNSCORED');
  });

  it('marks a non-scorable rename done when the entry mentions the skill', () => {
    expect(taskStatus(insert('RENAME', 0), ctx(['Đóng gói bằng docker compose']))).toBe('DONE_UNSCORED');
    expect(taskStatus(insert('RENAME', 0), ctx(['Viết API']))).toBe('TODO');
  });

  it('counts only SCORED and DONE_UNSCORED as done', () => {
    expect(['SCORED', 'DONE_UNSCORED', 'NEEDS_FILL', 'CHECKING', 'TODO'].map((s) => isDoneStatus(s as never))).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});
