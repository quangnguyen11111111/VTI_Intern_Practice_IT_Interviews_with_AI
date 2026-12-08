// Tác dụng: Hiển thị toàn bộ báo cáo độ phù hợp CV ↔ JD (điểm, yêu cầu đạt/thiếu, lỗ hổng, gợi ý).
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { fitApi } from '../../services/api/fitApi';
import { FIT_BAND_LABEL_KEY, PRACTICE_MODE_LABEL_KEY, skillRefId, skillRefLabel } from '../../types/intake';
import type { ConfirmationAnswer, FitAssessment, FitBand, IGapAction, JobRequirementProfile } from '../../types/intake';
import { CvImprovementPanel } from './CvImprovementPanel';
import { FitComparisonPanel } from './FitComparisonPanel';
import { buildFitSummary, GROUP_LABEL } from './fitSummary';
import type { RequirementGroup } from './fitSummary';
import { useT, type MessageKey } from '../../i18n/translate';
import { describeError } from '../../i18n/errorMessages';

interface FitReportViewProps {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  /** Primary call to action (e.g. acknowledge + go practise). Hidden when not provided. */
  onContinue?: () => void;
  continueLabel?: string;
  isContinuing?: boolean;
  onDownloadPdf?: () => void;
  /** Called with the updated assessment after a CV-tailoring confirmation. */
  onAssessmentChange?: (assessment: FitAssessment) => void;
}

// Tailwind's class scanner needs full literal class names -- keep one static entry per band.
const BAND_STYLES: Record<FitBand, { badge: string; ring: string }> = {
  STRONG: { badge: 'bg-emerald-500/15 text-emerald-700', ring: 'text-emerald-600' },
  MODERATE: { badge: 'bg-primary-500/15 text-primary-700', ring: 'text-primary-600' },
  STRETCH: { badge: 'bg-amber-500/15 text-amber-700', ring: 'text-amber-600' },
  MISMATCH: { badge: 'bg-rose-500/15 text-rose-700', ring: 'text-rose-600' },
};

const STAT_ORDER: Array<{ group: RequirementGroup; captionKey: MessageKey }> = [
  { group: 'MET', captionKey: 'fit.view.stat.MET' },
  { group: 'NOT_SHOWN', captionKey: 'fit.view.stat.NOT_SHOWN' },
  { group: 'MISSING', captionKey: 'fit.view.stat.MISSING' },
];

const actionHintKey = (type: IGapAction['type']): MessageKey => `fit.view.hint.${type}`;
const necessityKey = (necessity: IGapAction['necessity']): MessageKey => `fit.view.necessity.${necessity}`;

export const FitReportView: React.FC<FitReportViewProps> = ({
  assessment: assessmentProp,
  jobProfile,
  onContinue,
  continueLabel,
  isContinuing,
  onDownloadPdf,
  onAssessmentChange,
}) => {
  // Without a parent handler, keep confirmation updates locally so the view still reflects them.
  const { t, lang } = useT();
  const [localAssessment, setLocalAssessment] = useState<FitAssessment | null>(null);
  const assessment =
    !onAssessmentChange && localAssessment?._id === assessmentProp._id ? localAssessment : assessmentProp;
  const handleAssessmentChange = onAssessmentChange ?? setLocalAssessment;
  const [busyReq, setBusyReq] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const summary = buildFitSummary(assessment, jobProfile, lang);
  const continueText = continueLabel ?? t('fit.view.defaultContinue');
  const bandStyle = BAND_STYLES[assessment.band];
  const cvBuilderPath = `/fit/${assessment._id}/cv`;
  const circumference = 2 * Math.PI * 52;

  const confirm = async (requirementId: string, answer: ConfirmationAnswer) => {
    setBusyReq(requirementId);
    setActionError(null);
    try {
      handleAssessmentChange(await fitApi.confirmRequirement(assessment._id, requirementId, answer));
    } catch (err) {
      setActionError(describeError(err, 'fit.error.confirm', lang));
    } finally {
      setBusyReq(null);
    }
  };

  const labelOf = (requirementId: string) =>
    summary.rows.find((r) => r.requirement.id === requirementId)?.requirement.rawLabel ?? requirementId;

  return (
    <div className="space-y-6 print:space-y-4" id="fit-report-printable">
      {assessment.degradedInputs && (
        <div className="p-4 rounded-2xl border-2 border-amber-400/40 bg-amber-500/15 flex items-start gap-3" role="alert">
          <span className="text-xl leading-none">⚠️</span>
          <p className="text-sm text-amber-700">
            <span className="font-semibold">{t('fit.view.degradedTitle')}</span> {t('fit.view.degradedBody')}
          </p>
        </div>
      )}

      {/* 1. Kết luận — luôn nằm trong màn hình đầu tiên */}
      <section
        aria-label={t('fit.view.conclusion')}
        className="p-5 sm:p-6 rounded-3xl border border-line bg-gradient-to-br from-surface-2 to-surface space-y-5"
      >
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative w-28 h-28 flex-shrink-0">
            <svg viewBox="0 0 120 120" className="w-28 h-28 -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(12 52 36 / 0.1)" strokeWidth="12" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${(assessment.score / 100) * circumference} ${circumference}`}
                className={bandStyle.ring}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold text-fg">{Math.round(assessment.score)}</span>
              <span className="text-xs text-fg-subtle">/100</span>
            </div>
          </div>
          <div className="text-center sm:text-left space-y-2">
            <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${bandStyle.badge}`}>
              {t(FIT_BAND_LABEL_KEY[assessment.band])}
            </span>
            <p className="text-fg-soft font-medium" data-testid="fit-verdict">
              {summary.verdict}
            </p>
            <p className="text-xs text-fg-subtle">{t('fit.scoreDisclaimer')}</p>
          </div>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle -mb-2">
          {t('fit.view.overAll', { count: summary.rows.length })}
          {summary.counts.INTERVIEW_CHECK > 0 && t('fit.view.softChecked', { count: summary.counts.INTERVIEW_CHECK })}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {STAT_ORDER.map(({ group, captionKey }) => (
            <div key={group} className={`px-4 py-3 rounded-2xl border ${GROUP_LABEL[group].className}`}>
              <p className="text-2xl font-extrabold">{summary.counts[group]}</p>
              <p className="text-xs font-semibold">{t(captionKey)}</p>
            </div>
          ))}
        </div>

        {summary.bestGain > 0 && (
          <p className="text-sm text-fg-muted">
            {t('fit.view.bestGainBefore')} <strong className="text-emerald-700">{t('fit.view.points', { count: summary.bestGain })}</strong>.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 print:hidden">
          <Link
            to={cvBuilderPath}
            className="inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 rounded-2xl text-base font-bold text-white bg-primary-600 hover:bg-primary-700 shadow-lg shadow-forest-900/10 transition-colors"
          >
            {t('fit.view.tailorCv')}
          </Link>
          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              disabled={isContinuing}
              className="inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 rounded-2xl text-base font-bold text-primary-700 bg-primary-500/15 border border-primary-400/40 hover:bg-primary-500/25 disabled:opacity-60 transition-colors"
            >
              {isContinuing ? t('fit.view.preparing') : `🎯 ${continueText}`}
            </button>
          )}
        </div>
      </section>

      {assessment.previousAssessmentId && <FitComparisonPanel assessmentId={assessment._id} />}

      {/* 2. Việc nên làm ngay */}
      {summary.topActions.length > 0 && (
        <section aria-label={t('fit.view.todo')} className="space-y-3">
          <h3 className="font-bold text-fg">{t('fit.view.todo')}</h3>
          {actionError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-sm text-red-700">{actionError}</div>
          )}
          <ol className="space-y-2">
            {summary.topActions.map((action, index) => (
              <li
                key={action.requirementId}
                className="p-4 rounded-2xl border border-line bg-surface flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <span className="w-7 h-7 flex-shrink-0 rounded-full bg-primary-500/15 text-primary-700 font-bold text-sm flex items-center justify-center">
                  {index + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-fg">{labelOf(action.requirementId)}</p>
                  <p className="text-sm text-fg-muted">
                    {t(actionHintKey(action.type))} · {t(necessityKey(action.necessity))}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-700 border border-emerald-400/40 self-start sm:self-center">
                  {t('fit.view.points', { count: action.estimatedGain })}
                </span>
                <div className="flex gap-2 print:hidden">
                  {action.type === 'CONFIRM' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyReq === action.requirementId}
                        onClick={() => void confirm(action.requirementId, 'HAVE')}
                        className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                      >
                        {t('fit.view.iHave')}
                      </button>
                      <button
                        type="button"
                        disabled={busyReq === action.requirementId}
                        onClick={() => void confirm(action.requirementId, 'NOT_HAVE')}
                        className="px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50"
                      >
                        {t('fit.view.notYet')}
                      </button>
                    </>
                  ) : (
                    <Link
                      to={cvBuilderPath}
                      className="px-3 py-1.5 rounded-lg text-sm font-bold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25"
                    >
                      {t('fit.view.writeInCv')}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 3. Liên kết với buổi phỏng vấn */}
      {summary.interviewTopics.length > 0 && (
        <section aria-label={t('fit.view.interviewWillAsk')} className="p-5 rounded-2xl border border-line bg-surface space-y-3">
          <h3 className="font-bold text-fg">{t('fit.view.interviewFocus')}</h3>
          <ul className="flex flex-wrap gap-2">
            {summary.interviewTopics.map((row) => (
              <li
                key={row.requirement.id}
                className={`px-3 py-1.5 rounded-xl text-sm border ${GROUP_LABEL[row.group].className}`}
                title={t(GROUP_LABEL[row.group].labelKey)}
              >
                {row.requirement.rawLabel}
              </li>
            ))}
          </ul>
          <p className="text-sm text-fg-muted">
            {t('fit.view.suggestedMode')} <strong>{t(PRACTICE_MODE_LABEL_KEY[assessment.recommendedMode].title)}</strong> —{' '}
            {t(PRACTICE_MODE_LABEL_KEY[assessment.recommendedMode].description)}
          </p>
          {assessment.learningPlan.length > 0 && (
            <p className="text-sm text-fg-muted">
              {t('fit.view.learnMore')}{' '}
              {assessment.learningPlan
                .map((item) => skillRefLabel(item.skillId, '', lang))
                .filter(Boolean)
                .join(', ')}
            </p>
          )}
        </section>
      )}

      {/* 4. Chi tiết — thu gọn mặc định, mỗi yêu cầu một dòng */}
      <details className="group rounded-2xl border border-line bg-surface" open={false}>
        <summary className="cursor-pointer select-none px-5 py-4 font-bold text-fg flex items-center justify-between">
          {t('fit.view.details', { count: summary.rows.length })}
          <span className="text-fg-subtle text-sm font-medium group-open:hidden">{t('fit.view.expand')}</span>
          <span className="text-fg-subtle text-sm font-medium hidden group-open:inline">{t('fit.view.collapse')}</span>
        </summary>
        <ul className="divide-y divide-line border-t border-line">
          {summary.rows.map((row) => {
            const hasActions = (assessment.gapActions ?? []).some((a) => a.requirementId === row.requirement.id);
            const group = GROUP_LABEL[row.group];
            return (
              <li key={row.requirement.id} className="px-5 py-3">
                <details className="group/req">
                  <summary className={`flex items-start gap-3 ${hasActions ? 'cursor-pointer' : 'list-none'}`}>
                    <span className={`flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold border ${group.className}`}>
                      {t(group.labelKey)}
                    </span>
                    <span className="flex-1 text-sm text-fg-soft">
                      <span className="font-semibold">{row.requirement.rawLabel}</span>
                      <span className="text-fg-subtle"> · {t(necessityKey(row.requirement.necessity))}</span>
                      {row.item.matchedSkillId && skillRefId(row.item.matchedSkillId) && (
                        <span className="text-fg-subtle">{t('fit.view.matched', { skill: skillRefLabel(row.item.matchedSkillId, '', lang) })}</span>
                      )}
                    </span>
                    {hasActions && <span className="text-xs font-semibold text-primary-600 print:hidden">{t('fit.view.howToFix')}</span>}
                  </summary>
                  {hasActions && (
                    <div className="mt-3 print:hidden">
                      <CvImprovementPanel
                        key={`${assessment._id}:${row.requirement.id}`}
                        assessment={assessment}
                        jobProfile={jobProfile}
                        onAssessmentChange={handleAssessmentChange}
                        requirementId={row.requirement.id}
                      />
                    </div>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      </details>

      {assessment.cvFindings.length > 0 && (
        <details className="rounded-2xl border border-line bg-surface">
          <summary className="cursor-pointer select-none px-5 py-4 font-bold text-fg">
            {t('fit.view.cvFindings', { count: assessment.cvFindings.length })}
          </summary>
          <ul className="space-y-2 px-5 pb-5">
            {assessment.cvFindings.map((finding) => (
              <li key={`${finding.ruleId}:${finding.message}`} className="text-sm">
                <p className="font-semibold text-fg-soft">{finding.message}</p>
                <p className="text-fg-muted">{finding.suggestion}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="print:hidden">
        <button
          type="button"
          onClick={onDownloadPdf ?? (() => window.print())}
          className="text-sm font-semibold text-fg-muted hover:text-primary-600 underline underline-offset-2"
        >
          {t('fit.view.downloadPdf')}
        </button>
      </div>
    </div>
  );
};
