// Tác dụng: Luật CV-R06: khoảng trống công việc hơn 12 tháng không giải thích.
import { CvLintRule } from './types';

/** CV-R06 — an unexplained employment gap longer than 12 months between two roles. */
export const cvR06UnexplainedGap: CvLintRule = (cv) => {
  const closed = cv.experiences
    .filter((e) => e.fromYear !== null && e.toYear !== null)
    .sort((a, b) => (a.fromYear as number) - (b.fromYear as number));

  const findings = [];
  for (let i = 0; i < closed.length - 1; i++) {
    const current = closed[i];
    const next = closed[i + 1];
    const gapYears = (next.fromYear as number) - (current.toYear as number);
    if (gapYears > 1) {
      findings.push({
        ruleId: 'CV-R06',
        severity: 'MEDIUM' as const,
        message: `Có khoảng trống ${current.toYear}–${next.fromYear}.`,
        suggestion: 'Thêm một dòng ngắn giải thích khoảng trống này (học tập, dự án cá nhân, lý do).',
      });
    }
  }
  return findings;
};
