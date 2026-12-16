// Tác dụng: FITYEARS-1 (0 token): tính số năm dùng, năm dùng gần nhất của từng kỹ năng và tổng số năm kinh nghiệm từ
//   mốc năm các mục kinh nghiệm (`toYear` null = đang làm = năm hiện tại), thay cho số AI tự đoán; và tìm kỹ năng
//   được dùng trong kinh nghiệm / dự án (để tính `strength` đúng thiết kế §8.2).
/*
 * Vì sao: prompt bóc tách không cho AI biết hôm nay là năm nào, nên "06/2023 - nay" bị AI ghi 1 năm và
 * lastUsedYear null. FitEngine nhân các số này vào độ khớp từng yêu cầu: CV đủ mọi yêu cầu chỉ còn ~0,66 độ phủ MUST.
 * Ở đây số năm tính bằng code từ fromYear/toYear AI đã đọc (đọc mốc năm thì AI làm tốt, cộng trừ năm thì không).
 */

export interface ExperienceYearsInput {
  fromYear: number | null;
  toYear: number | null;
  skillIds: string[];
}

type Span = [number, number];

/** Khoảng năm của một mục kinh nghiệm; thiếu fromYear thì không tính được (null). */
function spanOf(e: ExperienceYearsInput, currentYear: number): Span | null {
  if (e.fromYear === null || e.fromYear === undefined) return null;
  const to = Math.min(e.toYear ?? currentYear, currentYear);
  const from = Math.min(e.fromYear, to);
  return [from, to];
}

/**
 * Số năm của hợp các khoảng (hai việc chồng thời gian không cộng đôi). Một khoảng trong cùng một năm (2023 - 2023)
 * tính 1 năm: chỉ có mốc năm, không biết tháng, và 0 năm sẽ làm yearsFit = 0 (mất trắng yêu cầu có số năm tối thiểu).
 */
export function unionYears(spans: Span[]): number {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let current: Span | null = null;
  for (const [from, to] of sorted) {
    if (current && from <= current[1]) {
      current[1] = Math.max(current[1], to);
      continue;
    }
    if (current) total += Math.max(1, current[1] - current[0]);
    current = [from, to];
  }
  if (current) total += Math.max(1, current[1] - current[0]);
  return total;
}

/** Tổng số năm kinh nghiệm từ mốc năm; không mục nào có fromYear → null (giữ số AI). */
export function deriveTotalYears(experiences: ExperienceYearsInput[], currentYear: number): number | null {
  const spans = experiences.map((e) => spanOf(e, currentYear)).filter((s): s is Span => s !== null);
  return spans.length > 0 ? unionYears(spans) : null;
}

/** Theo từng kỹ năng: số năm dùng (hợp các mục kinh nghiệm có kỹ năng đó) và năm dùng gần nhất. */
export function deriveSkillYears(
  experiences: ExperienceYearsInput[],
  currentYear: number
): Map<string, { yearsUsed: number; lastUsedYear: number }> {
  const spansBySkill = new Map<string, Span[]>();
  for (const e of experiences) {
    const span = spanOf(e, currentYear);
    if (!span) continue;
    for (const skillId of new Set(e.skillIds)) {
      const list = spansBySkill.get(skillId) ?? [];
      list.push(span);
      spansBySkill.set(skillId, list);
    }
  }
  const result = new Map<string, { yearsUsed: number; lastUsedYear: number }>();
  for (const [skillId, spans] of spansBySkill) {
    result.set(skillId, { yearsUsed: unionYears(spans), lastUsedYear: Math.max(...spans.map((s) => s[1])) });
  }
  return result;
}

/**
 * Kỹ năng "được dùng trong công việc": AI ghi nguồn là kinh nghiệm / dự án, HOẶC kỹ năng nằm trong skillIds của một
 * mục kinh nghiệm / dự án. Cần vế sau vì AI thường trả một kỹ năng hai lần (mục Kỹ năng + kinh nghiệm) và bước gộp
 * giữ mục đầu tiên, thường là mục Kỹ năng.
 */
export function isUsedInWork(
  skill: { skillId: string; source: string },
  workSkillIds: ReadonlySet<string>
): boolean {
  return skill.source === 'EXPERIENCE' || skill.source === 'PROJECT' || workSkillIds.has(skill.skillId);
}
