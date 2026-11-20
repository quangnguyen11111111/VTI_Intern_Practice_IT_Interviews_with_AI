// Tác dụng: Luật CV-R09: JD yêu cầu số năm cho một kỹ năng nhưng CV không ghi.
import { CvLintRule } from './types';

/** CV-R09 — JD requires a minimum number of years for a skill, CV doesn't state it. */
export const cvR09MissingYearsForRequiredSkill: CvLintRule = (cv, jd) => {
  if (!jd) return [];
  const findings = [];
  for (const requirement of jd.requirements) {
    if (!requirement.skillId || requirement.minYears === null) continue;
    const cvSkill = cv.skills.find((s) => s.skillId === requirement.skillId);
    if (cvSkill && cvSkill.yearsUsed === null) {
      findings.push({
        ruleId: 'CV-R09',
        severity: 'MEDIUM' as const,
        skillId: cvSkill.skillId,
        message: `JD cần ${requirement.minYears} năm ${requirement.label}. CV chưa nêu thời lượng.`,
        suggestion: `Ghi rõ "${requirement.label} — ${requirement.minYears} năm".`,
      });
    }
  }
  return findings;
};
