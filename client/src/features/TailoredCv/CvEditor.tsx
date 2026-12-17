// Tác dụng: Trình soạn CV theo JD: sửa từng mục; câu gợi ý vừa áp dụng hiện tại chỗ trong khung nét đứt (sửa được,
//   Giữ / Bỏ, bấm "Đề xuất cho …" để mở yêu cầu tương ứng bên trái).
import React from 'react';
import type { TailoredCvDraft, TailoredCvEntry } from '../../types/intake';
import {
  countPending,
  hasPlaceholder,
  mergeNormal,
  removeBullet,
  replaceBullet,
  splitBullets,
  type EntryKind,
  type PendingSuggestion,
} from './pendingSuggestions';
import { useT, type MessageKey } from '../../i18n/translate';

/** Câu đề xuất chờ duyệt ngay trong CV (MATCH-2 bước 2) và các thao tác trên nó. */
export interface SuggestionHandlers {
  list: PendingSuggestion[];
  /** Tên yêu cầu JD của câu đề xuất (hiện "Đề xuất cho: …"). */
  labelOf: (requirementId: string) => string;
  onEdit: (item: PendingSuggestion, text: string) => void;
  onKeep: (item: PendingSuggestion) => void;
  /** Gọi sau khi câu đã bị xoá khỏi bản nháp. */
  onDrop: (item: PendingSuggestion) => void;
  /** Mở dòng yêu cầu tương ứng ở danh sách bên trái. */
  onOpen: (requirementId: string) => void;
}

interface CvEditorProps {
  draft: TailoredCvDraft;
  onChange: (updater: (prev: TailoredCvDraft) => TailoredCvDraft) => void;
  /** Entry to highlight right after a bullet was inserted, e.g. "experiences-0". */
  highlightKey?: string | null;
  suggestions?: SuggestionHandlers;
}

const BTN_PRIMARY = 'px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50';
const BTN_GREY = 'px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50';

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

/** Một câu đề xuất trong CV: khung nét đứt, sửa tại chỗ, Giữ (khi đã điền hết [...]) / Bỏ (câu viết lại → trả câu gốc). */
const PendingCard: React.FC<{
  kind: EntryKind;
  entryIndex: number;
  bulletIndex: number;
  text: string;
  suggestion: PendingSuggestion;
  onChange: CvEditorProps['onChange'];
  handlers: SuggestionHandlers;
}> = ({ kind, entryIndex, bulletIndex, text, suggestion, onChange, handlers }) => {
  const { t } = useT();
  const unfilled = hasPlaceholder(text);
  const edit = (value: string) => {
    const oneLine = value.replace(/\n/g, ' ');
    onChange((prev) => replaceBullet(prev, kind, entryIndex, bulletIndex, oneLine));
    handlers.onEdit(suggestion, oneLine);
  };
  const drop = () => {
    // Tìm lại theo nội dung trong bản nháp mới nhất, phòng khi vị trí đã đổi. Câu viết lại (bước 4) thì trả câu gốc về chỗ cũ.
    onChange((prev) => {
      const at = prev[kind][entryIndex]?.bullets.findIndex((b) => b.trim() === suggestion.text.trim()) ?? -1;
      if (at < 0) return prev;
      return suggestion.replaces
        ? replaceBullet(prev, kind, entryIndex, at, suggestion.replaces)
        : removeBullet(prev, kind, entryIndex, at);
    });
    handlers.onDrop(suggestion);
  };
  return (
    <div
      data-testid="pending-suggestion"
      data-req={suggestion.requirementId}
      className="rounded-xl border-2 border-dashed border-primary-400/70 bg-primary-500/5 p-3 space-y-2"
    >
      <button
        type="button"
        onClick={() => handlers.onOpen(suggestion.requirementId)}
        title={t('cv.pending.openRow')}
        className="text-xs font-semibold text-primary-700 hover:underline text-left"
      >
        ✨ {t('cv.pending.for', { label: handlers.labelOf(suggestion.requirementId) })}
      </button>
      <textarea
        value={text}
        onChange={(e) => edit(e.target.value)}
        rows={2}
        aria-label={t('cv.pending.edit')}
        className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/25"
      />
      {suggestion.replaces && (
        <p data-testid="pending-original" className="text-xs text-fg-subtle">
          {t('cv.pending.replaces')} <span className="line-through">{suggestion.replaces}</span>
        </p>
      )}
      {unfilled && <p className="text-xs text-primary-700">{t('cv.pending.fillFirst')}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={unfilled} onClick={() => handlers.onKeep(suggestion)} className={BTN_PRIMARY}>
          {t('cv.pending.keep')}
        </button>
        <button type="button" onClick={drop} className={BTN_GREY}>
          {suggestion.replaces ? t('cv.pending.dropRestore') : t('cv.pending.drop')}
        </button>
      </div>
    </div>
  );
};

const EntryEditor: React.FC<{
  kind: EntryKind;
  entry: TailoredCvEntry;
  index: number;
  onChange: CvEditorProps['onChange'];
  highlighted: boolean;
  suggestions?: SuggestionHandlers;
}> = ({ kind, entry, index, onChange, highlighted, suggestions }) => {
  const { t } = useT();
  const update = (patch: Partial<TailoredCvEntry>) =>
    onChange((prev) => ({ ...prev, [kind]: prev[kind].map((e, i) => (i === index ? { ...e, ...patch } : e)) }));
  const remove = () => onChange((prev) => ({ ...prev, [kind]: prev[kind].filter((_, i) => i !== index) }));
  const isExperience = kind === 'experiences';
  const noBullets = entry.bullets.every((b) => !b.trim());
  const list = suggestions?.list ?? [];
  const { normal, pending } = splitBullets(entry.bullets, list);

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
      <LinesField
        label={t('cv.editor.bullets')}
        hint={t('cv.editor.bulletsHint')}
        values={normal}
        onChange={(next) => update({ bullets: mergeNormal(entry.bullets, list, next) })}
        placeholder={
          isExperience
            ? t('cv.editor.bulletsPlaceholderExperience')
            : t('cv.editor.bulletsPlaceholderProject')
        }
      />
      {suggestions &&
        pending.map((p) => (
          <PendingCard
            key={p.index}
            kind={kind}
            entryIndex={index}
            bulletIndex={p.index}
            text={p.text}
            suggestion={p.suggestion}
            onChange={onChange}
            handlers={suggestions}
          />
        ))}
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

export const CvEditor: React.FC<CvEditorProps> = ({ draft, onChange, highlightKey, suggestions }) => {
  const { t } = useT();
  const pendingCount = suggestions ? countPending(suggestions.list, draft) : 0;
  const set =<K extends keyof TailoredCvDraft>(key: K, value: TailoredCvDraft[K]) =>
    onChange((prev) => ({ ...prev, [key]: value }));

  const entries = (kind: EntryKind, titleKey: MessageKey, addLabelKey: MessageKey) => (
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
          suggestions={suggestions}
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
      {pendingCount > 0 && (
        <p className="flex items-start gap-2 text-xs text-fg-muted" data-testid="pending-legend">
          <span className="flex-shrink-0 px-1.5 rounded border-2 border-dashed border-primary-400/70 bg-primary-500/5 font-bold text-primary-700">
            {t('cv.pending.legend', { count: pendingCount })}
          </span>
          {t('cv.pending.legendText')}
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
