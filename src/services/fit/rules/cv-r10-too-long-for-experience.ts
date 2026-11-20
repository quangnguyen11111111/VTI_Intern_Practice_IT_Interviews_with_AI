// Tác dụng: Luật CV-R10: CV dài hơn 2 trang trong khi kinh nghiệm dưới 3 năm.
import { CvLintRule } from './types';

/** CV-R10 — CV is more than 2 pages while the candidate has under 3 years of experience. */
export const cvR10TooLongForExperience: CvLintRule = (cv) => {
  if (cv.pageCount === null || cv.totalYears === null) return [];
  if (cv.pageCount <= 2 || cv.totalYears >= 3) return [];
  return [
    {
      ruleId: 'CV-R10',
      severity: 'LOW',
      message: 'CV hơn 2 trang với dưới 3 năm kinh nghiệm.',
      suggestion: 'Rút gọn còn 1–2 trang, giữ lại phần sát JD nhất.',
    },
  ];
};
