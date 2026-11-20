// Tác dụng: Luật CV-R11: hơn 60% yêu cầu BẮT BUỘC của JD không có kỹ năng tương ứng trong CV.
import { CvLintRule } from './types';

/** CV-R11 — over 60% of JD MUST-have requirements have no matching skill in the CV at all. */
export const cvR11MostlyMissingMustHaves: CvLintRule = (cv, jd) => {
  if (!jd) return [];
  const mustRequirements = jd.requirements.filter((r) => r.necessity === 'MUST' && r.skillId);
  if (mustRequirements.length === 0) return [];

  const cvSkillIds = new Set(cv.skills.map((s) => s.skillId));
  const missing = mustRequirements.filter((r) => !cvSkillIds.has(r.skillId as string));
  const missingRatio = missing.length / mustRequirements.length;

  if (missingRatio <= 0.6) return [];
  return [
    {
      ruleId: 'CV-R11',
      severity: 'HIGH',
      message: 'Hơn 60% yêu cầu bắt buộc (MUST-have) của JD đang ở trạng thái thiếu.',
      suggestion: 'Hồ sơ còn cách JD này khá xa. Xem lộ trình học bên dưới, hoặc thử JD ở cấp độ thấp hơn một bậc.',
    },
  ];
};
