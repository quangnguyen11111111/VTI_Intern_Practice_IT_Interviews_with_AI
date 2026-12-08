// Tác dụng: Khối so sánh điểm phù hợp giữa hai lần đánh giá.
import React, { useEffect, useState } from 'react';
import { fitApi } from '../../services/api/fitApi';
import { FIT_BAND_LABEL_KEY } from '../../types/intake';
import { useT } from '../../i18n/translate';
import type { AssessmentComparison, RequirementChangeKind } from '../../types/intake';

interface FitComparisonPanelProps {
  assessmentId: string;
}

const CHANGE_STYLE: Record<RequirementChangeKind, { icon: string; className: string }> = {
  IMPROVED: { icon: '▲', className: 'text-emerald-700' },
  REGRESSED: { icon: '▼', className: 'text-rose-700' },
  UNCHANGED: { icon: '•', className: 'text-fg-subtle' },
};

// Before/after against the previous assessment of the same JD (e.g. after re-uploading the edited CV).
export const FitComparisonPanel: React.FC<FitComparisonPanelProps> = ({ assessmentId }) => {
  const { t } = useT();
  const [result, setResult] = useState<{ id: string; comparison: AssessmentComparison | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fitApi
      .compare(assessmentId)
      .then((comparison) => {
        if (!cancelled) setResult({ id: assessmentId, comparison });
      })
      .catch(() => {
        // The comparison is a nice-to-have; the report itself stays usable without it.
        if (!cancelled) setResult({ id: assessmentId, comparison: null });
      });
    return () => {
      cancelled = true;
    };
  }, [assessmentId]);

  const comparison = result?.id === assessmentId ? result.comparison : null;
  if (!comparison) return null;

  const changed = comparison.items.filter((item) => item.change !== 'UNCHANGED');
  const deltaClass = comparison.scoreDelta > 0 ? 'text-emerald-700' : comparison.scoreDelta < 0 ? 'text-rose-700' : 'text-fg-muted';

  return (
    <div className="p-5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 space-y-3">
      <h3 className="font-bold text-fg">{t('fit.compare.title')}</h3>
      <p className="text-fg-soft">
        {t('fit.compare.score')} <strong>{comparison.scoreBefore}</strong> → <strong>{comparison.scoreAfter}</strong>{' '}
        <span className={`font-bold ${deltaClass}`}>
          ({comparison.scoreDelta > 0 ? '+' : ''}
          {comparison.scoreDelta})
        </span>
        {comparison.bandBefore !== comparison.bandAfter && (
          <>
            {' '}
            · {t(FIT_BAND_LABEL_KEY[comparison.bandBefore])} → {t(FIT_BAND_LABEL_KEY[comparison.bandAfter])}
          </>
        )}
      </p>
      {changed.length > 0 ? (
        <ul className="space-y-1">
          {changed.map((item) => {
            const style = CHANGE_STYLE[item.change];
            return (
              <li key={item.requirementId} className={`text-sm ${style.className}`}>
                {style.icon} {item.label}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">{t('fit.compare.noChange')}</p>
      )}
    </div>
  );
};
