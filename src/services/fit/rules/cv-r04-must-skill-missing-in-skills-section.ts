// Tác dụng: Luật CV-R04: kỹ năng BẮT BUỘC của JD có dùng trong Kinh nghiệm nhưng thiếu ở mục Skills.
import { CvLintRule } from './types';

/** CV-R04 — JD MUST-have skill is demonstrated in Experience but absent from the Skills section. */
export const cvR04MustSkillMissingInSkillsSection: CvLintRule = (cv, jd) => {
  if (!jd) return [];
  const mustSkillIds = new Set(
    jd.requirements.filter((r) => r.necessity === 'MUST' && r.skillId).map((r) => r.skillId as string)
  );
  return cv.skills
    .filter(
      (skill) =>
        mustSkillIds.has(skill.skillId) && skill.inExperienceOrProject && !skill.inSkillsSection
    )
    .map((skill) => ({
      ruleId: 'CV-R04',
      severity: 'HIGH' as const,
      skillId: skill.skillId,
      message: `JD yêu cầu ${skill.label} và bạn đã làm thật, nhưng CV không ghi ở mục Kỹ năng.`,
      suggestion: `Thêm ${skill.label} vào mục Kỹ năng — dễ bị hệ thống lọc tự động loại nếu thiếu.`,
    }));
};
