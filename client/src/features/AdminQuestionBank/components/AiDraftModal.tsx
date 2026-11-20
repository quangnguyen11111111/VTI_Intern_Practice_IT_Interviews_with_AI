// Tác dụng: Hộp thoại nhờ AI soạn nháp câu hỏi mới cho ngân hàng câu hỏi.
import React, { useState } from 'react';
import type { AiDraftRequest } from '../types';
import type { TaxonomyOption } from '../hooks/useTaxonomyOptions';

interface AiDraftModalProps {
  isOpen: boolean;
  roles: TaxonomyOption[];
  levels: TaxonomyOption[];
  skills: TaxonomyOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: AiDraftRequest) => void;
}

const inputClass =
  'w-full border border-line rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25';

export const AiDraftModal: React.FC<AiDraftModalProps> = ({
  isOpen,
  roles,
  levels,
  skills,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [roleCode, setRoleCode] = useState('');
  const [levelCode, setLevelCode] = useState('');
  const [skillCodes, setSkillCodes] = useState<string[]>([]);
  const [count, setCount] = useState(5);

  if (!isOpen) return null;

  const canSubmit = roleCode && levelCode && skillCodes.length > 0 && count >= 1;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-lg mx-4 p-6">
        <h2 className="text-lg font-bold text-fg mb-1">Soạn câu hỏi nháp bằng AI</h2>
        <p className="text-xs text-fg-muted mb-4">
          AI chỉ tạo bản DRAFT — phải kiểm duyệt và publish thủ công, không tự động vào ngân hàng.
        </p>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-fg-muted">Role</label>
            <select className={inputClass} value={roleCode} onChange={(e) => setRoleCode(e.target.value)}>
              <option value="">— Chọn role —</option>
              {roles.map((role) => (
                <option key={role._id} value={role.code}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-fg-muted">Level</label>
            <select className={inputClass} value={levelCode} onChange={(e) => setLevelCode(e.target.value)}>
              <option value="">— Chọn level —</option>
              {levels.map((level) => (
                <option key={level._id} value={level.code}>
                  {level.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-fg-muted">Kỹ năng (giữ Ctrl/Cmd để chọn nhiều)</label>
            <select
              multiple
              className={`${inputClass} h-28`}
              value={skillCodes}
              onChange={(e) => setSkillCodes(Array.from(e.target.selectedOptions).map((o) => o.value))}
            >
              {skills.map((skill) => (
                <option key={skill._id} value={skill.code}>
                  {skill.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-fg-muted">Số lượng câu hỏi</label>
            <input
              type="number"
              min={1}
              max={20}
              className={inputClass}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-line">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-fg-muted border border-line rounded-md hover:bg-surface-2"
          >
            Huỷ
          </button>
          <button
            onClick={() => onSubmit({ roleCode, levelCode, skillCodes, count })}
            disabled={!canSubmit || isSubmitting}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Đang soạn...' : 'Soạn bằng AI'}
          </button>
        </div>
      </div>
    </div>
  );
};
