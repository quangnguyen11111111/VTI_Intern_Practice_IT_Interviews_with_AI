// Tác dụng: Hiển thị báo cáo độ phù hợp CV ↔ JD, chỉ để xem và quyết định (MATCH-1): kết luận + điểm, bảng đối
//   chiếu từng yêu cầu JD lọc được, trình bày CV, chủ đề phỏng vấn. Mọi thao tác sửa CV nằm ở trang /fit/:id/cv.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FIT_BAND_LABEL_KEY, PRACTICE_MODE_LABEL_KEY, skillRefId, skillRefLabel } from '../../types/intake';
import type { FitAssessment, FitBand, ICvFinding, IGapAction, JobRequirementProfile } from '../../types/intake';
import { FitComparisonPanel } from './FitComparisonPanel';
import { buildFitSummary, filterRows, GROUP_LABEL } from './fitSummary';
import type { RequirementFilter, RequirementGroup, RequirementRow } from './fitSummary';
import { isMessageKey, useT, type MessageKey } from '../../i18n/translate';

interface FitReportViewProps {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  /** Primary call to action (e.g. acknowledge + go practise). Hidden when not provided. */
  onContinue?: () => void;
  continueLabel?: string;
  isContinuing?: boolean;
  onDownloadPdf?: () => void;
}

// Tailwind's class scanner needs full literal class names -- keep one static entry per band.
const BAND_STYLES: Record<FitBand, { badge: string; ring: string }> = {
  STRONG: { badge: 'bg-emerald-500/15 text-emerald-700', ring: 'text-emerald-600' },
  MODERATE: { badge: 'bg-primary-500/15 text-primary-700', ring: 'text-primary-600' },
  STRETCH: { badge: 'bg-amber-500/15 text-amber-700', ring: 'text-amber-600' },
  MISMATCH: { badge: 'bg-rose-500/15 text-rose-700', ring: 'text-rose-600' },
};

const STAT_GROUPS: RequirementGroup[] = ['MET', 'NOT_SHOWN', 'MISSING', 'INTERVIEW_CHECK'];
const SEVERITY_ORDER: ICvFinding['severity'][] = ['HIGH', 'MEDIUM', 'LOW'];
const SEVERITY_CLASS: Record<ICvFinding['severity'], string> = {
  HIGH: 'bg-rose-500/15 text-rose-700',
  MEDIUM: 'bg-amber-500/15 text-amber-700',
  LOW: 'bg-surface-3 text-fg-muted',
};

const necessityKey = (necessity: IGapAction['necessity']): MessageKey => `fit.view.necessity.${necessity}`;
const locationKey = (kind: IGapAction['locations'][number]['kind']): MessageKey => `fit.improve.location.${kind}`;

/** Lý do cụ thể (theo reasonCode) nếu từ điển có, không thì lời giải thích chung của loại việc. */
const whyKey = (action: IGapAction): MessageKey => {
  const key = `fit.improve.reason.${action.reasonCode}`;
  return isMessageKey(key) ? key : `fit.improve.type.${action.type}.hint`;
};

export const FitReportView: React.FC<FitReportViewProps> = ({
  assessment,
  jobProfile,
  onContinue,
  continueLabel,
  isContinuing,
  onDownloadPdf,
}) => {
  const { t, lang } = useT();
  const [filter, setFilter] = useState<RequirementFilter>('ALL');

  const summary = buildFitSummary(assessment, jobProfile, lang);
  const visibleRows = filterRows(summary.rows, filter);
  const continueText = continueLabel ?? t('fit.view.defaultContinue');
  const bandStyle = BAND_STYLES[assessment.band];
  const cvBuilderPath = `/fit/${assessment._id}/cv`;
  const circumference = 2 * Math.PI * 52;
  const findings = [...assessment.cvFindings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
  );

  // Bấm lại ô đang chọn thì bỏ lọc.
  const toggleFilter = (group: RequirementGroup) => setFilter((current) => (current === group ? 'ALL' : group));

  const renderEvidence = (row: RequirementRow) => {
    const parts: string[] = [];
    if (row.item.matchedSkillId && skillRefId(row.item.matchedSkillId)) {
      parts.push(skillRefLabel(row.item.matchedSkillId, '', lang));
    }
    for (const l of row.action?.locations ?? []) {
      parts.push(`${t(locationKey(l.kind))}${l.kind === 'SKILL_SECTION' ? '' : ` “${l.title}”`}`);
    }
    if (parts.length > 0) return `${t('fit.view.inCv')} ${parts.join(', ')}`;
    return row.group === 'MET' || row.group === 'INTERVIEW_CHECK' ? null : t('fit.view.notInCv');
  };

  const renderRow = (row: RequirementRow) => {
    const group = GROUP_LABEL[row.group];
    const action = row.action;
    const evidence = renderEvidence(row);
    const fixable = action !== null && action.type !== 'LEARN' && action.estimatedGain > 0;
    return (
      <li key={row.requirement.id} className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-3">
        <span
          className={`flex-shrink-0 self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border ${group.className}`}
        >
          <span aria-hidden="true">{group.icon}</span>
          {t(group.labelKey)}
        </span>
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-sm text-fg">
            <span className="font-semibold">{row.requirement.rawLabel}</span>
            <span className="text-fg-subtle"> · {t(necessityKey(row.requirement.necessity))}</span>
          </p>
          {evidence && <p className="text-xs text-fg-muted">{evidence}</p>}
          {action && row.group !== 'MET' && <p className="text-xs text-fg-muted">{t(whyKey(action))}</p>}
        </div>
        {action && row.group !== 'MET' && (
          <div className="flex sm:flex-col items-center sm:items-end gap-2 flex-shrink-0">
            <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-surface-3 text-fg-soft">
              {t(`fit.improve.type.${action.type}.title`)}
            </span>
            {fixable && (
              <span
                className="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-700 border border-emerald-400/40"
                title={t('fit.improve.gainTitle')}
              >
                {t('fit.view.points', { count: action.estimatedGain })}
              </span>
            )}
            {fixable && (
              <Link
                to={`${cvBuilderPath}?req=${encodeURIComponent(row.requirement.id)}`}
                className="text-xs font-semibold text-primary-600 hover:underline print:hidden"
              >
                {t('fit.view.fixInCv')}
              </Link>
            )}
          </div>
        )}
      </li>
    );
  };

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

      {/* 1. Kết luận + bộ lọc + hai nút đi tiếp */}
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
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" role="group" aria-label={t('fit.view.filterLabel')}>
          {STAT_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              aria-pressed={filter === group}
              disabled={summary.counts[group] === 0}
              onClick={() => toggleFilter(group)}
              className={`px-4 py-3 rounded-2xl border text-left transition disabled:opacity-50 disabled:cursor-default ${GROUP_LABEL[group].className} ${
                filter === group ? 'ring-2 ring-offset-1 ring-primary-500' : 'hover:brightness-95'
              }`}
            >
              <p className="text-2xl font-extrabold">{summary.counts[group]}</p>
              <p className="text-xs font-semibold">{t(`fit.view.stat.${group}`)}</p>
            </button>
          ))}
        </div>

        {summary.fixableCount > 0 && (
          <p className="text-sm text-fg-muted">
            {t('fit.view.fixableCount', { count: summary.fixableCount, gain: summary.bestGain })}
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

      {/* 2. Bảng đối chiếu từng yêu cầu (thay "Việc nên làm ngay" + chi tiết gập lồng nhau cũ) */}
      <section aria-label={t('fit.view.table')} className="rounded-2xl border border-line bg-surface">
        <div className="px-4 sm:px-5 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-fg">{t('fit.view.table')}</h3>
            <p className="text-xs text-fg-subtle">{t('fit.view.tableHint')}</p>
          </div>
          <div className="flex flex-wrap gap-1.5 print:hidden" role="group" aria-label={t('fit.view.filterLabel')}>
            <button
              type="button"
              aria-pressed={filter === 'ALL'}
              onClick={() => setFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                filter === 'ALL' ? 'bg-primary-600 text-white border-primary-600' : 'border-line text-fg-muted hover:bg-surface-2'
              }`}
            >
              {t('fit.view.filterAll')} ({summary.rows.length})
            </button>
            {STAT_GROUPS.filter((g) => summary.counts[g] > 0).map((group) => (
              <button
                key={group}
                type="button"
                aria-pressed={filter === group}
                onClick={() => toggleFilter(group)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                  filter === group ? 'bg-primary-600 text-white border-primary-600' : 'border-line text-fg-muted hover:bg-surface-2'
                }`}
              >
                {t(GROUP_LABEL[group].labelKey)} ({summary.counts[group]})
              </button>
            ))}
          </div>
        </div>
        {visibleRows.length > 0 ? (
          <ul className="divide-y divide-line" data-testid="fit-requirement-table">
            {visibleRows.map(renderRow)}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-fg-muted italic">{t('fit.view.emptyFilter')}</p>
        )}
      </section>

      {/* 3. Trình bày CV: mở sẵn, không phụ thuộc JD */}
      <section aria-label={t('fit.view.cvReadability')} className="p-5 rounded-2xl border border-line bg-surface space-y-3">
        <div>
          <h3 className="font-bold text-fg">
            {t('fit.view.cvReadability')}
            {findings.length > 0 && <span className="text-fg-subtle font-semibold"> ({findings.length})</span>}
          </h3>
          <p className="text-xs text-fg-subtle">{t('fit.view.cvReadabilityHint')}</p>
        </div>
        {findings.length > 0 ? (
          <ul className="space-y-2">
            {findings.map((finding) => (
              <li key={`${finding.ruleId}:${finding.message}`} className="flex items-start gap-3 text-sm">
                <span className={`flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold ${SEVERITY_CLASS[finding.severity]}`}>
                  {t(`fit.view.severity.${finding.severity}`)}
                </span>
                <div>
                  <p className="font-semibold text-fg-soft">{finding.message}</p>
                  <p className="text-fg-muted">{finding.suggestion}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-emerald-700">✓ {t('fit.view.cvReadabilityOk')}</p>
        )}
      </section>

      {/* 4. Liên kết với buổi phỏng vấn */}
      {summary.interviewTopics.length > 0 && (
        <section aria-label={t('fit.view.interviewFocus')} className="p-5 rounded-2xl border border-line bg-surface space-y-3">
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
