// Tác dụng: Test FITYEARS-1 (skill-usage.ts): số năm dùng / năm dùng gần nhất / tổng số năm tính từ mốc năm kinh nghiệm,
//   "nay" = năm hiện tại, hai việc chồng thời gian không cộng đôi, và nhận ra kỹ năng được dùng trong công việc.
import { describe, expect, it } from 'vitest';
import {
  deriveSkillYears,
  deriveTotalYears,
  isUsedInWork,
  unionYears,
} from '../../src/services/intake/skill-usage';

const NOW = 2026;

describe('skill-usage (FITYEARS-1)', () => {
  it('"06/2023 - nay" (toYear null) tính tới năm hiện tại: 3 năm, dùng gần nhất năm nay (ca FC01)', () => {
    const years = deriveSkillYears([{ fromYear: 2023, toYear: null, skillIds: ['react', 'git'] }], NOW);
    expect(years.get('react')).toEqual({ yearsUsed: 3, lastUsedYear: 2026 });
    expect(years.get('git')).toEqual({ yearsUsed: 3, lastUsedYear: 2026 });
    expect(deriveTotalYears([{ fromYear: 2023, toYear: null, skillIds: [] }], NOW)).toBe(3);
  });

  it('hai việc liền nhau / chồng nhau không cộng đôi; việc trong một năm tính 1 năm', () => {
    expect(unionYears([[2018, 2021], [2021, 2026]])).toBe(8);
    expect(unionYears([[2020, 2024], [2022, 2023]])).toBe(4);
    expect(unionYears([[2023, 2023]])).toBe(1);
    expect(unionYears([[2019, 2019], [2023, 2024]])).toBe(2);
  });

  it('kỹ năng chỉ có ở việc cũ: số năm và năm dùng gần nhất theo việc đó', () => {
    const years = deriveSkillYears(
      [
        { fromYear: 2018, toYear: 2021, skillIds: ['redux', 'react'] },
        { fromYear: 2021, toYear: null, skillIds: ['react', 'zustand'] },
      ],
      NOW
    );
    expect(years.get('redux')).toEqual({ yearsUsed: 3, lastUsedYear: 2021 });
    expect(years.get('react')).toEqual({ yearsUsed: 8, lastUsedYear: 2026 });
    expect(years.get('zustand')).toEqual({ yearsUsed: 5, lastUsedYear: 2026 });
  });

  it('thiếu fromYear thì không suy ra được (null / không có trong map) → giữ số của AI', () => {
    const exp = [{ fromYear: null, toYear: 2024, skillIds: ['java'] }];
    expect(deriveSkillYears(exp, NOW).has('java')).toBe(false);
    expect(deriveTotalYears(exp, NOW)).toBeNull();
    expect(deriveTotalYears([], NOW)).toBeNull();
  });

  it('toYear ghi sau năm hiện tại bị kẹp về năm hiện tại', () => {
    expect(deriveTotalYears([{ fromYear: 2024, toYear: 2030, skillIds: [] }], NOW)).toBe(2);
  });

  it('isUsedInWork: nguồn kinh nghiệm/dự án, hoặc mục Kỹ năng nhưng có trong một kinh nghiệm', () => {
    const work = new Set(['react']);
    expect(isUsedInWork({ skillId: 'react', source: 'SKILL_SECTION' }, work)).toBe(true);
    expect(isUsedInWork({ skillId: 'vue', source: 'PROJECT' }, work)).toBe(true);
    expect(isUsedInWork({ skillId: 'vue', source: 'SKILL_SECTION' }, work)).toBe(false);
    expect(isUsedInWork({ skillId: 'aws', source: 'CERT' }, work)).toBe(false);
  });
});
