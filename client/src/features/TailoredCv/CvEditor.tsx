// Tác dụng: Trình soạn CV theo JD: sửa từng mục, chèn gợi ý.
import React, { useMemo } from 'react';
import type { TailoredCvDraft, TailoredCvEntry } from '../../types/intake';
import { buildAddedMatcher } from './draftOps';
import { useT, type MessageKey } from '../../i18n/translate';

interface CvEditorProps {
  draft: TailoredCvDraft;
  onChange: (updater: (prev: TailoredCvDraft) => TailoredCvDraft) => void;
  /** Entry to highlight right after a bullet was inserted, e.g. "experiences-0". */
  highlightKey?: string | null;
  /** Cac cau da them tu goi y; dong khop se duoc to mau trong o gach dau dong. */
  addedTexts?: string[];
}

type IsAdded = (line: string) => boolean;

// Khung chung cho textarea va lop nen to mau: phai giong het nhau (padding, border, font) de chu trung khop.
const fieldBox = 'w-full px-3 py-2 rounded-xl border text-sm whitespace-pre-wrap break-words';

/**
 * O gach dau dong co to mau tung dong duoc them tu goi y.
 * Lop nen (div trong luong layout) quyet dinh chieu cao va ve nen <mark>;
 * textarea trong suot nam de len tren nen nguoi dung van go binh thuong.
 */
const HighlightLinesField: React.FC<{
  label: string;
  hint?: string;
  values: string[];
  rows?: number;
  onChange: (values: string[]) => void;
  placeholder?: string;
  isAdded: IsAdded;
}> = ({ label, hint, values, rows = 3, onChange, placeholder, isAdded }) => (
  <label className="block">
    <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">{label}</span>
    {hint && <span className="block text-xs text-fg-subtle">{hint}</span>}
    <div className="relative mt-1">
      <div
        aria-hidden="true"
        data-testid="bullets-backdrop"
        className={`${fieldBox} border-line bg-surface text-transparent select-none`}
        style={{ minHeight: `calc(${rows} * 1.25rem + 1rem + 2px)` }}
      >
        {values.map((line, i) => (
          <React.Fragment key={i}>
            {isAdded(line) ? (
              <mark data-added="true" className="bg-amber-300/50 text-transparent rounded-sm">
                {line}
              </mark>
            ) : (
              line
            )}
            {'\n'}
          </React.Fragment>
        ))}
        {' '}
      </div>
      <textarea
        value={listToLines(values)}
        onChange={(e) => onChange(linesToList(e.target.value))}
        placeholder={placeholder}
        className={`${fieldBox} absolute inset-0 h-full resize-none overflow-hidden border-transparent bg-transparent text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/25`}
      />
    </div>
  </label>
);

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-line bg-surface text-sm text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/25';

const linesToList = (value: string) => value.split('\n');
const listToLines = (values: string[]) => values.join('\n');

const LinesField: React.FC<{
  label: string;
  hint?: string;
  values: string[];
  rows?: number;
  onChange: (values: string[]) => void;
  placeholder?: string;
}> = ({ label, hint, values, rows = 3, onChange, placeholder }) => (
  <label className="block">
    <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">{label}</span>
    {hint && <span className="block text-xs text-fg-subtle">{hint}</span>}
    <textarea
      value={listToLines(values)}
      onChange={(e) => onChange(linesToList(e.target.value))}
      rows={Math.max(rows, values.length + 1)}
      placeholder={placeholder}
      className={`${inputClass} mt-1`}
    />
  </label>
);

const EntryEditor: React.FC<{
  kind: 'experiences' | 'projects';
  entry: TailoredCvEntry;
  index: number;
  onChange: CvEditorProps['onChange'];
  highlighted: boolean;
  isAdded: IsAdded;
}> = ({ kind, entry, index, onChange, highlighted, isAdded }) => {
  const { t } = useT();
  const update = (patch: Partial<TailoredCvEntry>) =>
    onChange((prev) => ({ ...prev, [kind]: prev[kind].map((e, i) => (i === index ? { ...e, ...patch } : e)) }));
  const remove = () => onChange((prev) => ({ ...prev, [kind]: prev[kind].filter((_, i) => i !== index) }));
  const isExperience = kind === 'experiences';
  const noBullets = entry.bullets.every((b) => !b.trim());
  const addedCount = entry.bullets.filter(isAdded).length;

  return (
    <div
      id={`cv-${kind}-${index}`}
      className={`p-4 rounded-2xl border space-y-2 transition-colors ${
        highlighted ? 'border-primary-500 bg-primary-500/5' : 'border-line bg-surface'
      }`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          value={entry.title}
          onChange={(e) => update({ title: e.target.value })}
          placeholder={isExperience ? t('cv.editor.jobTitle') : t('cv.editor.projectName')}
          className={`${inputClass} font-semibold sm:col-span-1`}
        />
        <input
          value={entry.subtitle}
          onChange={(e) => update({ subtitle: e.target.value })}
          placeholder={isExperience ? t('cv.editor.company') : t('cv.editor.role')}
          className={inputClass}
        />
        <input
          value={entry.period}
          onChange={(e) => update({ period: e.target.value })}
          placeholder={t('cv.editor.period')}
          className={inputClass}
        />
      </div>
      <input
        value={entry.technologies.join(', ')}
        onChange={(e) => update({ technologies: e.target.value.split(',').map((item) => item.trimStart()) })}
        placeholder={t('cv.editor.technologies')}
        className={inputClass}
      />
      {addedCount > 0 && (
        <p className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-300/40 text-amber-800">
          {t('cv.editor.addedCount', { count: addedCount })}
        </p>
      )}
      <HighlightLinesField
        label={t('cv.editor.bullets')}
        hint={t('cv.editor.bulletsHint')}
        values={entry.bullets}
        isAdded={isAdded}
        onChange={(bullets) => update({ bullets })}
        placeholder={
          isExperience
            ? t('cv.editor.bulletsPlaceholderExperience')
            : t('cv.editor.bulletsPlaceholderProject')
        }
      />
      {isExperience && noBullets && (
        <p className="text-xs text-amber-700">{t('cv.editor.emptyExperience')}</p>
      )}
      <button type="button" onClick={remove} className="text-xs font-semibold text-rose-600 hover:underline">
        {t('cv.editor.removeEntry')}
      </button>
    </div>
  );
};

const emptyEntry = (): TailoredCvEntry => ({ title: '', subtitle: '', period: '', technologies: [], bullets: [] });

export const CvEditor: React.FC<CvEditorProps> = ({ draft, onChange, highlightKey, addedTexts }) => {
  const { t } = useT();
  const isAdded = useMemo(() => buildAddedMatcher(addedTexts ?? []), [addedTexts]);
  const hasAdded = [...draft.experiences, ...draft.projects].some((e) => e.bullets.some(isAdded));
  const set =<K extends keyof TailoredCvDraft>(key: K, value: TailoredCvDraft[K]) =>
    onChange((prev) => ({ ...prev, [key]: value }));

  const entries = (kind: 'experiences' | 'projects', titleKey: MessageKey, addLabelKey: MessageKey) => (
    <section className="space-y-3">
      <h3 className="font-bold text-fg">{t(titleKey)}</h3>
      {draft[kind].map((entry, index) => (
        <EntryEditor
          key={`${kind}-${index}`}
          kind={kind}
          entry={entry}
          index={index}
          onChange={onChange}
          highlighted={highlightKey === `${kind}-${index}`}
          isAdded={isAdded}
        />
      ))}
      <button
        type="button"
        onClick={() => onChange((prev) => ({ ...prev, [kind]: [...prev[kind], emptyEntry()] }))}
        className="text-sm font-semibold text-primary-600 hover:underline"
      >
        + {t(addLabelKey)}
      </button>
    </section>
  );

  return (
    <div className="space-y-6">
      {hasAdded && (
        <p className="flex items-center gap-2 text-xs text-fg-muted">
          <mark className="px-1.5 rounded-sm bg-amber-300/50 text-fg">{t('cv.editor.highlightLegend')}</mark>
          {t('cv.editor.highlightLegendText')}
        </p>
      )}
      <section className="space-y-2">
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">{t('cv.editor.headline')}</span>
          <input value={draft.headline} onChange={(e) => set('headline', e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">{t('cv.section.summary')}</span>
          <textarea
            value={draft.summary}
            onChange={(e) => set('summary', e.target.value)}
            rows={3}
            maxLength={1500}
            className={`${inputClass} mt-1`}
          />
        </label>
        <LinesField
          label={t('cv.section.skills')}
          hint={t('cv.editor.skillsHint')}
          values={draft.skills}
          rows={4}
          onChange={(skills) => set('skills', skills)}
        />
      </section>

      {entries('experiences', 'cv.section.experiences', 'cv.editor.addExperience')}
      {entries('projects', 'cv.section.projects', 'cv.editor.addProject')}

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <LinesField label={t('cv.section.achievements')} values={draft.achievements} onChange={(v) => set('achievements', v)} />
        <LinesField label={t('cv.section.educations')} values={draft.educations} onChange={(v) => set('educations', v)} />
        <LinesField label={t('cv.section.certifications')} values={draft.certifications} onChange={(v) => set('certifications', v)} />
        <LinesField label={t('cv.section.languages')} values={draft.languages} onChange={(v) => set('languages', v)} />
      </section>
    </div>
  );
};
