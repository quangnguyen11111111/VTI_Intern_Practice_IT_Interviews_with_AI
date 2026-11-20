// Tác dụng: Luật CV-R05: CV viết tên kỹ năng khác cách JD viết (nên đổi cho khớp).
import { CvLintRule, normalizeLabel } from './types';

/** CV-R05 — the CV spells a shared skill differently from how the JD spells it. */
export const cvR05SkillLabelMismatch: CvLintRule = (cv, jd) => {
  if (!jd) return [];
  const findings = [];
  for (const requirement of jd.requirements) {
    if (!requirement.skillId) continue;
    const cvSkill = cv.skills.find((s) => s.skillId === requirement.skillId);
    if (!cvSkill) continue;
    if (normalizeLabel(cvSkill.label) !== normalizeLabel(requirement.label)) {
      findings.push({
        ruleId: 'CV-R05',
        severity: 'LOW' as const,
        skillId: cvSkill.skillId,
        message: `JD viết "${requirement.label}", CV bạn viết "${cvSkill.label}".`,
        suggestion: `Nên dùng đúng cách viết của JD: "${requirement.label}".`,
      });
    }
  }
  return findings;
};
