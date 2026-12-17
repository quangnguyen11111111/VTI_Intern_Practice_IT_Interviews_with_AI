// Tác dụng: Tab "Xem JD" ở trang soạn CV theo JD (MATCH-1 bước 4): đọc lại JD ngay cạnh CV khi viết. Server không lưu
//   nguyên văn JD nên hiện bản đã bóc tách: yêu cầu theo mức cần thiết (kèm CV gốc đã thể hiện tới đâu, yêu cầu đã sửa
//   được trong bản này) và danh sách công việc.
import React from 'react';
import type { FitAssessment, JobRequirementProfile, NecessityLevel } from '../../types/intake';
import { GROUP_LABEL, GROUP_OF_STATUS } from '../FitReport/fitSummary';
import { useT } from '../../i18n/translate';

interface JdPanelProps {
  jobProfile: JobRequirementProfile | null;
  assessment: FitAssessment | null;
  /** Yêu cầu đã được server tính là "đã sửa" trong bản CV đang soạn. */
  appliedIds: ReadonlySet<string>;
}

const NECESSITY_ORDER: NecessityLevel[] = ['MUST', 'NICE', 'PLUS'];

export const JdPanel: React.FC<JdPanelProps> = ({ jobProfile, assessment, appliedIds }) => {
  const { t } = useT();
  if (!jobProfile) return <p className="text-sm text-fg-muted italic">{t('cv.jd.empty')}</p>;

  const statusById = new Map((assessment?.breakdown ?? []).map((b) => [b.requirementId, GROUP_OF_STATUS[b.status]]));
  const jobTitle = jobProfile.interviewInsights?.jobTitle ?? jobProfile.label;
  const meta = [jobProfile.domain, jobProfile.location, jobProfile.employmentType].filter(Boolean).join(' · ');

  return (
    <div className="space-y-4" data-testid="jd-panel">
      <div>
        <p className="font-bold text-fg">{jobTitle}</p>
        {meta && <p className="text-xs text-fg-subtle">{meta}</p>}
        <p className="mt-1 text-xs text-fg-muted">{t('cv.jd.hint')}</p>
      </div>

      {NECESSITY_ORDER.map((necessity) => {
        const items = jobProfile.requirements.filter((r) => r.necessity === necessity);
        if (items.length === 0) return null;
        return (
          <section key={necessity} className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg-subtle">
              {t(`intake.necessity.${necessity}`)} ({items.length})
            </h3>
            <ul className="space-y-1.5">
              {items.map((r) => {
                const group = statusById.get(r.id);
                const fixedHere = appliedIds.has(r.id);
                const style = fixedHere ? GROUP_LABEL.MET : group ? GROUP_LABEL[group] : null;
                return (
                  <li key={r.id} className="flex items-start gap-2 text-sm">
                    <span
                      className={`flex-shrink-0 w-5 h-5 mt-0.5 rounded-md border text-xs font-bold flex items-center justify-center ${
                        style?.className ?? 'border-line text-fg-subtle'
                      }`}
                      title={fixedHere ? t('cv.jd.fixedHere') : style ? t(style.labelKey) : undefined}
                    >
                      {style?.icon ?? '·'}
                    </span>
                    <span className="text-fg-soft">
                      {r.rawLabel}
                      {fixedHere && <span className="text-emerald-700 text-xs font-semibold"> · {t('cv.jd.fixedHere')}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {jobProfile.responsibilities.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-subtle">{t('cv.jd.responsibilities')}</h3>
          <ul className="list-disc pl-5 space-y-1 text-sm text-fg-soft">
            {jobProfile.responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
