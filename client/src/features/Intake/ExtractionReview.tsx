// Tác dụng: Màn hình xem và sửa kết quả bóc tách JD/CV trước khi dùng.
import React, { useState } from 'react';
import { skillRefId, skillRefLabel } from '../../types/intake';
import type { CandidateProfile, ICandidateSkill, IJobRequirement, JobRequirementProfile, NecessityLevel, RequirementCategory } from '../../types/intake';

const NECESSITY_OPTIONS: NecessityLevel[] = ['MUST', 'NICE', 'PLUS'];
const NECESSITY_LABEL: Record<NecessityLevel, string> = { MUST: 'Bắt buộc', NICE: 'Nên có', PLUS: 'Cộng điểm' };
const CATEGORY_OPTIONS: RequirementCategory[] = ['TECH', 'EXPERIENCE', 'EDUCATION', 'SOFT', 'LANGUAGE', 'OTHER'];
const CATEGORY_LABEL: Record<RequirementCategory, string> = {
  TECH: 'Công nghệ',
  EXPERIENCE: 'Kinh nghiệm',
  EDUCATION: 'Học vấn',
  SOFT: 'Kỹ năng mềm',
  LANGUAGE: 'Ngoại ngữ',
  OTHER: 'Khác',
};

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
              <th className="px-4 py-3 text-left">Yêu cầu</th>
              <th className="px-4 py-3 text-left">Mức độ</th>
              <th className="px-4 py-3 text-left">Nhóm</th>
              <th className="px-4 py-3 text-left">Số năm tối thiểu</th>
              <th className="px-4 py-3 text-left">Trọng số</th>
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
                    placeholder="Ví dụ: 3 năm kinh nghiệm React"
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
                        {NECESSITY_LABEL[option]}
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
                        {CATEGORY_LABEL[option]}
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
                  <button type="button" onClick={() => removeRow(row.id)} className="text-rose-600 hover:text-rose-700" title="Xóa yêu cầu">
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
        + Thêm yêu cầu
      </button>

      <button
        type="button"
        disabled={isSaving || rows.length === 0}
        onClick={() => onConfirm(rows)}
        className={`w-full px-6 py-3.5 rounded-2xl text-base font-bold text-white transition-all ${
          isSaving || rows.length === 0 ? 'bg-forest-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 shadow-lg shadow-forest-900/10'
        }`}
      >
        {isSaving ? 'Đang lưu...' : 'Xác nhận yêu cầu JD'}
      </button>
    </div>
  );
}

function CvSkillsTable({ profile, onConfirm, isSaving }: CvReviewProps) {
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
              <th className="px-4 py-3 text-left">Kỹ năng</th>
              <th className="px-4 py-3 text-left">Bằng chứng</th>
              <th className="px-4 py-3 text-left">Số năm</th>
              <th className="px-4 py-3 text-left">Năm dùng gần nhất</th>
              <th className="px-4 py-3 text-left">Độ mạnh</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row, index) => (
              <tr key={`${skillRefId(row.skillId) ?? 'skill'}-${index}`} className="hover:bg-surface-2/60">
                <td className="px-4 py-2.5 font-semibold text-fg-soft min-w-[160px]">
                  {skillRefLabel(row.skillId, skillRefId(row.skillId) ?? 'Kỹ năng')}
                  <span className="block text-xs font-normal text-fg-subtle">{row.mentions} lần xuất hiện</span>
                  {row.textVerified === false && (
                    <span
                      className="mt-1 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700"
                      title="AI ghi kỹ năng này nhưng không tìm thấy tên nó trong CV. Hệ thống đã hạ mức bằng chứng. Nếu bạn thật sự có kỹ năng này, hãy ghi rõ vào CV; nếu không, bấm xoá."
                    >
                      Không thấy trong CV
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={row.evidence}
                    onChange={(event) => updateRow(index, { evidence: event.target.value as ICandidateSkill['evidence'] })}
                    className={selectClass}
                  >
                    <option value="EXPLICIT">Ghi rõ</option>
                    <option value="INFERRED">Suy ra</option>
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
                  <button type="button" onClick={() => removeRow(index)} className="text-rose-600 hover:text-rose-700" title="Xóa kỹ năng sai">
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
                  Không trích xuất được kỹ năng nào từ CV.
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
        {isSaving ? 'Đang lưu...' : 'Xác nhận kỹ năng CV'}
      </button>
    </div>
  );
}

export const ExtractionReview: React.FC<ExtractionReviewProps> = (props) => {
  if (props.kind === 'JD') return <JdRequirementsTable {...props} />;
  return <CvSkillsTable {...props} />;
};
