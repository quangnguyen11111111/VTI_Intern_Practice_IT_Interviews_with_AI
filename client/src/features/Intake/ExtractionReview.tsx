// Tác dụng: Màn hình xem và sửa kết quả bóc tách JD/CV trước khi dùng.
import React, { useState } from 'react';
import { skillRefId, skillRefLabel } from '../../types/intake';
import { useT } from '../../i18n/translate';
import type { CandidateProfile, ICandidateSkill, IJobRequirement, JobRequirementProfile, NecessityLevel, RequirementCategory } from '../../types/intake';

const NECESSITY_OPTIONS: NecessityLevel[] = ['MUST', 'NICE', 'PLUS'];
const CATEGORY_OPTIONS: RequirementCategory[] = ['TECH', 'EXPERIENCE', 'EDUCATION', 'SOFT', 'LANGUAGE', 'OTHER'];

let requirementCounter = 0;
const nextRequirementId = () => `req-manual-${Date.now()}-${requirementCounter++}`;

interface JdReviewProps {
  kind: 'JD';
  profile: JobRequirementProfile;
  onConfirm: (requirements: IJobRequirement[]) => void;
  isSaving: boolean;
}

interface CvReviewProps {
  kind: 'CV';
  profile: CandidateProfile;
  onConfirm: (skills: ICandidateSkill[]) => void;
  isSaving: boolean;
}

type ExtractionReviewProps = JdReviewProps | CvReviewProps;

const numberInputClass =
  'w-full px-2 py-1.5 rounded-lg border border-line bg-surface text-sm text-fg-soft focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none';
const selectClass = numberInputClass + ' appearance-none';

function JdRequirementsTable({ profile, onConfirm, isSaving }: JdReviewProps) {
  const { t } = useT();
  const [rows, setRows] = useState<IJobRequirement[]>(profile.requirements);

  const updateRow = (id: string, patch: Partial<IJobRequirement>) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeRow = (id: string) => setRows((prev) => prev.filter((row) => row.id !== id));

  const addRow = () =>
    setRows((prev) => [
      ...prev,
      { id: nextRequirementId(), rawLabel: '', skillIds: [], necessity: 'NICE', minYears: null, weight: 0.5, category: 'TECH' },
    ]);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-fg-muted uppercase text-xs font-bold tracking-wider">
            <tr>
              <th className="px-4 py-3 text-left">{t('intake.review.requirement')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.necessity')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.category')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.minYears')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.weight')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-surface-2/60">
                <td className="px-4 py-2.5 min-w-[220px]">
                  <input
                    value={row.rawLabel}
                    onChange={(event) => updateRow(row.id, { rawLabel: event.target.value })}
                    className={numberInputClass}
                    placeholder={t('intake.review.requirementPlaceholder')}
                  />
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={row.necessity}
                    onChange={(event) => updateRow(row.id, { necessity: event.target.value as NecessityLevel })}
                    className={selectClass}
                  >
                    {NECESSITY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {t(`intake.necessity.${option}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={row.category}
                    onChange={(event) => updateRow(row.id, { category: event.target.value as RequirementCategory })}
                    className={selectClass}
                  >
                    {CATEGORY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {t(`intake.category.${option}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2.5 w-28">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={row.minYears ?? ''}
                    onChange={(event) =>
                      updateRow(row.id, { minYears: event.target.value === '' ? null : Number(event.target.value) })
                    }
                    className={numberInputClass}
                    placeholder="—"
                  />
                </td>
                <td className="px-4 py-2.5 w-24">
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={row.weight}
                    onChange={(event) => updateRow(row.id, { weight: Number(event.target.value) })}
                    className={numberInputClass}
                  />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button type="button" onClick={() => removeRow(row.id)} className="text-rose-600 hover:text-rose-700" title={t('intake.review.removeRequirement')}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button type="button" onClick={addRow} className="text-sm font-semibold text-primary-600 hover:text-primary-700">
        {t('intake.review.addRequirement')}
      </button>

      <button
        type="button"
        disabled={isSaving || rows.length === 0}
        onClick={() => onConfirm(rows)}
        className={`w-full px-6 py-3.5 rounded-2xl text-base font-bold text-white transition-all ${
          isSaving || rows.length === 0 ? 'bg-forest-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 shadow-lg shadow-forest-900/10'
        }`}
      >
        {isSaving ? t('intake.review.saving') : t('intake.review.confirmJd')}
      </button>
    </div>
  );
}

function CvSkillsTable({ profile, onConfirm, isSaving }: CvReviewProps) {
  const { t, lang } = useT();
  const [rows, setRows] = useState<ICandidateSkill[]>(profile.skills);

  const updateRow = (index: number, patch: Partial<ICandidateSkill>) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const removeRow = (index: number) => setRows((prev) => prev.filter((_, i) => i !== index));

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-fg-muted uppercase text-xs font-bold tracking-wider">
            <tr>
              <th className="px-4 py-3 text-left">{t('intake.review.skill')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.evidence')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.years')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.lastUsedYear')}</th>
              <th className="px-4 py-3 text-left">{t('intake.review.strength')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row, index) => (
              <tr key={`${skillRefId(row.skillId) ?? 'skill'}-${index}`} className="hover:bg-surface-2/60">
                <td className="px-4 py-2.5 font-semibold text-fg-soft min-w-[160px]">
                  {skillRefLabel(row.skillId, skillRefId(row.skillId) ?? t('intake.skillFallback'), lang)}
                  <span className="block text-xs font-normal text-fg-subtle">{t('intake.review.mentions', { count: row.mentions })}</span>
                  {row.textVerified === false && (
                    <span
                      className="mt-1 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700"
                      title={t('intake.review.notInCvTitle')}
                    >
                      {t('intake.review.notInCv')}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={row.evidence}
                    onChange={(event) => updateRow(index, { evidence: event.target.value as ICandidateSkill['evidence'] })}
                    className={selectClass}
                  >
                    <option value="EXPLICIT">{t('intake.review.evidence.EXPLICIT')}</option>
                    <option value="INFERRED">{t('intake.review.evidence.INFERRED')}</option>
                  </select>
                </td>
                <td className="px-4 py-2.5 w-24">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={row.yearsUsed ?? ''}
                    onChange={(event) =>
                      updateRow(index, { yearsUsed: event.target.value === '' ? null : Number(event.target.value) })
                    }
                    className={numberInputClass}
                    placeholder="—"
                  />
                </td>
                <td className="px-4 py-2.5 w-28">
                  <input
                    type="number"
                    min={1990}
                    max={2100}
                    value={row.lastUsedYear ?? ''}
                    onChange={(event) =>
                      updateRow(index, { lastUsedYear: event.target.value === '' ? null : Number(event.target.value) })
                    }
                    className={numberInputClass}
                    placeholder="—"
                  />
                </td>
                <td className="px-4 py-2.5 w-24">
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={row.strength}
                    onChange={(event) => updateRow(index, { strength: Number(event.target.value) })}
                    className={numberInputClass}
                  />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button type="button" onClick={() => removeRow(index)} className="text-rose-600 hover:text-rose-700" title={t('intake.review.removeSkill')}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-fg-subtle italic">
                  {t('intake.review.noSkills')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        disabled={isSaving}
        onClick={() => onConfirm(rows)}
        className={`w-full px-6 py-3.5 rounded-2xl text-base font-bold text-white transition-all ${
          isSaving ? 'bg-forest-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 shadow-lg shadow-forest-900/10'
        }`}
      >
        {isSaving ? t('intake.review.saving') : t('intake.review.confirmCv')}
      </button>
    </div>
  );
}

export const ExtractionReview: React.FC<ExtractionReviewProps> = (props) => {
  if (props.kind === 'JD') return <JdRequirementsTable {...props} />;
  return <CvSkillsTable {...props} />;
};
