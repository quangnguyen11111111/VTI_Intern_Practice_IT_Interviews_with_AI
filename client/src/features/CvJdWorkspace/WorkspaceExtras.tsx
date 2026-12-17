// Tác dụng: Các mục phụ, thu gọn sẵn, ở cuối cột trái màn hình đối chiếu (MATCH-2): trình bày CV (lỗi không phụ thuộc
//   JD), buổi phỏng vấn sẽ hỏi gì + chế độ gợi ý, công việc trong JD, so sánh với lần đánh giá trước.
import React from 'react';
import type { FitAssessment, ICvFinding, JobRequirementProfile } from '../../types/intake';
import { PRACTICE_MODE_LABEL_KEY } from '../../types/intake';
import { useT } from '../../i18n/translate';
import { FitComparisonPanel } from './FitComparisonPanel';
import type { RequirementRow } from './requirementRows';

interface WorkspaceExtrasProps {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  rows: RequirementRow[];
}

const SEVERITY_ORDER: ICvFinding['severity'][] = ['HIGH', 'MEDIUM', 'LOW'];
const SEVERITY_CLASS: Record<ICvFinding['severity'], string> = {
  HIGH: 'bg-rose-500/15 text-rose-700',
  MEDIUM: 'bg-amber-500/15 text-amber-700',
  LOW: 'bg-surface-3 text-fg-muted',
};
const BOX = 'rounded-2xl border border-line bg-surface';
const SUMMARY = 'cursor-pointer select-none px-4 py-3 text-sm font-bold text-fg';

export const WorkspaceExtras: React.FC<WorkspaceExtrasProps> = ({ assessment, jobProfile, rows }) => {
  const { t } = useT();
  const findings = [...assessment.cvFindings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
  );
  const topics = rows.filter((r) => r.step !== 'DONE').slice(0, 6);
  const responsibilities = jobProfile?.responsibilities ?? [];

  return (
    <div className="space-y-3">
      <details className={BOX}>
        <summary className={SUMMARY}>
          {t('fit.view.cvReadability')} ({findings.length})
        </summary>
        <div className="px-4 pb-4 space-y-2">
          <p className="text-xs text-fg-subtle">{t('fit.view.cvReadabilityHint')}</p>
          {findings.length === 0 ? (
            <p className="text-sm text-emerald-700">✓ {t('fit.view.cvReadabilityOk')}</p>
          ) : (
            <ul className="space-y-2">
              {findings.map((f) => (
                <li key={`${f.ruleId}:${f.message}`} className="flex items-start gap-2 text-sm">
                  <span className={`flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold ${SEVERITY_CLASS[f.severity]}`}>
                    {t(`fit.view.severity.${f.severity}`)}
                  </span>
                  <span>
                    <span className="block font-semibold text-fg-soft">{f.message}</span>
                    <span className="block text-fg-muted">{f.suggestion}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      {topics.length > 0 && (
        <details className={BOX}>
          <summary className={SUMMARY}>{t('fit.view.interviewFocus')}</summary>
          <div className="px-4 pb-4 space-y-2 text-sm text-fg-muted">
            <ul className="list-disc pl-5 space-y-1">
              {topics.map((r) => (
                <li key={r.id}>{r.label}</li>
              ))}
            </ul>
            <p>
              {t('fit.view.suggestedMode')} <strong>{t(PRACTICE_MODE_LABEL_KEY[assessment.recommendedMode].title)}</strong> —{' '}
              {t(PRACTICE_MODE_LABEL_KEY[assessment.recommendedMode].description)}
            </p>
          </div>
        </details>
      )}

      {responsibilities.length > 0 && (
        <details className={BOX}>
          <summary className={SUMMARY}>{t('cv.jd.responsibilities')}</summary>
          <ul className="px-4 pb-4 list-disc pl-9 space-y-1 text-sm text-fg-soft">
            {responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      )}

      {assessment.previousAssessmentId && <FitComparisonPanel assessmentId={assessment._id} />}
    </div>
  );
};
