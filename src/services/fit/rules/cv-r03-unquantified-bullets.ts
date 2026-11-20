// Tác dụng: Luật CV-R03: dưới 30% gạch đầu dòng kinh nghiệm có kết quả đo được bằng số.
import { CvLintRule, hasQuantifiedMetric } from './types';

/** CV-R03 — fewer than 30% of experience bullet points carry a quantified result. */
export const cvR03UnquantifiedBullets: CvLintRule = (cv) => {
  if (cv.bulletLines.length === 0) return [];
  const quantified = cv.bulletLines.filter(hasQuantifiedMetric).length;
  const ratio = quantified / cv.bulletLines.length;
  if (ratio >= 0.3) return [];
  return [
    {
      ruleId: 'CV-R03',
      severity: 'MEDIUM',
      message: 'Dưới 30% gạch đầu dòng có số liệu định lượng.',
      suggestion: "Đổi 'tối ưu hiệu năng' thành 'giảm thời gian phản hồi API từ 800ms xuống 120ms'.",
    },
  ];
};
