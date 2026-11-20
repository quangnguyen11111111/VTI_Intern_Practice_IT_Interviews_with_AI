// Tác dụng: Luật CV-R01: CV không có mục Kỹ năng (Skills) rõ ràng.
import { CvLintRule } from './types';

/** CV-R01 — no clearly identifiable technical Skills section. */
export const cvR01MissingSkillsSection: CvLintRule = (cv) => {
  if (cv.hasSkillsSection) return [];
  return [
    {
      ruleId: 'CV-R01',
      severity: 'HIGH',
      message: 'Không tìm thấy mục Kỹ năng kỹ thuật rõ ràng.',
      suggestion:
        'Thêm mục "Kỹ năng" liệt kê ngôn ngữ, framework, công cụ — hệ thống lọc CV tự động tìm mục này đầu tiên.',
    },
  ];
};
