import React from 'react';
import type { TailoredCvDraft, TailoredCvEntry } from '../../types/intake';

interface CvEditorProps {
  draft: TailoredCvDraft;
  onChange: (updater: (prev: TailoredCvDraft) => TailoredCvDraft) => void;
  /** Entry to highlight right after a bullet was inserted, e.g. "experiences-0". */
  highlightKey?: string | null;
}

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
}> = ({ kind, entry, index, onChange, highlighted }) => {
  const update = (patch: Partial<TailoredCvEntry>) =>
    onChange((prev) => ({ ...prev, [kind]: prev[kind].map((e, i) => (i === index ? { ...e, ...patch } : e)) }));
  const remove = () => onChange((prev) => ({ ...prev, [kind]: prev[kind].filter((_, i) => i !== index) }));
  const isExperience = kind === 'experiences';
  const noBullets = entry.bullets.every((b) => !b.trim());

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
          placeholder={isExperience ? 'Chức danh' : 'Tên dự án'}
          className={`${inputClass} font-semibold sm:col-span-1`}
        />
        <input
          value={entry.subtitle}
          onChange={(e) => update({ subtitle: e.target.value })}
          placeholder={isExperience ? 'Công ty' : 'Vai trò'}
          className={inputClass}
        />
        <input
          value={entry.period}
          onChange={(e) => update({ period: e.target.value })}
          placeholder="Thời gian (vd 2022 – nay)"
          className={inputClass}
        />
      </div>
      <input
        value={entry.technologies.join(', ')}
        onChange={(e) => update({ technologies: e.target.value.split(',').map((t) => t.trimStart()) })}
        placeholder="Công nghệ (ngăn cách bằng dấu phẩy)"
        className={inputClass}
      />
      <LinesField
        label="Gạch đầu dòng"
        hint="Mỗi dòng là một gạch đầu dòng."
        values={entry.bullets}
        onChange={(bullets) => update({ bullets })}
        placeholder={
          isExperience
            ? 'Dán các gạch đầu dòng từ CV cũ của bạn, hoặc bấm "Thêm vào CV" ở cột gợi ý.'
            : 'Mô tả dự án, việc bạn làm, kết quả.'
        }
      />
      {isExperience && noBullets && (
        <p className="text-xs text-amber-700">Mục này chưa có nội dung — hệ thống không lưu CV gốc nên bạn cần bổ sung.</p>
      )}
      <button type="button" onClick={remove} className="text-xs font-semibold text-rose-600 hover:underline">
        Xóa mục này
      </button>
    </div>
  );
};

const emptyEntry = (): TailoredCvEntry => ({ title: '', subtitle: '', period: '', technologies: [], bullets: [] });

export const CvEditor: React.FC<CvEditorProps> = ({ draft, onChange, highlightKey }) => {
  const set = <K extends keyof TailoredCvDraft>(key: K, value: TailoredCvDraft[K]) =>
    onChange((prev) => ({ ...prev, [key]: value }));

  const entries = (kind: 'experiences' | 'projects', title: string, addLabel: string) => (
    <section className="space-y-3">
      <h3 className="font-bold text-fg">{title}</h3>
      {draft[kind].map((entry, index) => (
        <EntryEditor
          key={`${kind}-${index}`}
          kind={kind}
          entry={entry}
          index={index}
          onChange={onChange}
          highlighted={highlightKey === `${kind}-${index}`}
        />
      ))}
      <button
        type="button"
        onClick={() => onChange((prev) => ({ ...prev, [kind]: [...prev[kind], emptyEntry()] }))}
        className="text-sm font-semibold text-primary-600 hover:underline"
      >
        + {addLabel}
      </button>
    </section>
  );

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">Chức danh mong muốn</span>
          <input value={draft.headline} onChange={(e) => set('headline', e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">Tóm tắt</span>
          <textarea
            value={draft.summary}
            onChange={(e) => set('summary', e.target.value)}
            rows={3}
            maxLength={1500}
            className={`${inputClass} mt-1`}
          />
        </label>
        <LinesField
          label="Kỹ năng"
          hint="Mỗi dòng một kỹ năng; kỹ năng khớp JD đã được xếp lên đầu."
          values={draft.skills}
          rows={4}
          onChange={(skills) => set('skills', skills)}
        />
      </section>

      {entries('experiences', 'Kinh nghiệm làm việc', 'Thêm kinh nghiệm')}
      {entries('projects', 'Dự án', 'Thêm dự án')}

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <LinesField label="Thành tích nổi bật" values={draft.achievements} onChange={(v) => set('achievements', v)} />
        <LinesField label="Học vấn" values={draft.educations} onChange={(v) => set('educations', v)} />
        <LinesField label="Chứng chỉ" values={draft.certifications} onChange={(v) => set('certifications', v)} />
        <LinesField label="Ngoại ngữ" values={draft.languages} onChange={(v) => set('languages', v)} />
      </section>
    </div>
  );
};
