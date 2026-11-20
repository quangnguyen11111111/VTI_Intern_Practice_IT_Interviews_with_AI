// Tác dụng: Luật CV-R07: CV lập trình viên không có link GitHub/portfolio.
import { CvLintRule } from './types';

/** CV-R07 — a developer CV with no GitHub/portfolio link. */
export const cvR07MissingPortfolioLink: CvLintRule = (cv) => {
  if (!cv.isDeveloperRole || cv.hasGithubOrPortfolioLink) return [];
  return [
    {
      ruleId: 'CV-R07',
      severity: 'MEDIUM',
      message: 'Vị trí lập trình viên nhưng không có link GitHub/portfolio.',
      suggestion: 'Thêm link GitHub hoặc sản phẩm đã làm.',
    },
  ];
};
