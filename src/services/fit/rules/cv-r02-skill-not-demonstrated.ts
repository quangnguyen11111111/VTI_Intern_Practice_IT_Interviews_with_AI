// Tác dụng: Luật CV-R02: kỹ năng chỉ được liệt kê ở mục Skills, không thấy dùng trong Kinh nghiệm/Dự
//   án.
import { CvLintRule } from './types';

/** CV-R02 — a skill is only listed under Skills, never shown as used in Experience/Projects. */
export const cvR02SkillNotDemonstrated: CvLintRule = (cv) => {
  return cv.skills
    .filter((skill) => skill.inSkillsSection && !skill.inExperienceOrProject)
    .map((skill) => ({
      ruleId: 'CV-R02',
      severity: 'HIGH' as const,
      skillId: skill.skillId,
      message: `Bạn ghi ${skill.label} nhưng không có chỗ nào cho thấy đã dùng.`,
      suggestion: `Thêm 1 gạch đầu dòng mô tả bạn dùng ${skill.label} để làm gì.`,
    }));
};
