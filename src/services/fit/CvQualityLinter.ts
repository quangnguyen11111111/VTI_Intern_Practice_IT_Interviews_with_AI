// Tác dụng: Chạy 11 luật `rules/cv-r01..r11` trên CV.
import { injectable } from 'tsyringe';
import { CV_LINT_RULES, CvLintFinding, CvLintInput, JdLintInput, SEVERITY_PENALTY } from './rules';

export interface CvQualityLintResult {
  score: number;
  findings: CvLintFinding[];
}

@injectable()
export class CvQualityLinter {
  lint(cv: CvLintInput, jd: JdLintInput | null, enabledRuleIds: string[]): CvQualityLintResult {
    const findings: CvLintFinding[] = [];

    for (const ruleId of enabledRuleIds) {
      const rule = CV_LINT_RULES[ruleId];
      if (!rule) continue;
      findings.push(...rule(cv, jd));
    }

    const penalty = findings.reduce((sum, f) => sum + SEVERITY_PENALTY[f.severity], 0);
    const score = Math.max(0, 100 - penalty);

    return { score, findings };
  }
}
