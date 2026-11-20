// Tác dụng: Hộp thoại thêm/sửa blueprint phỏng vấn (số câu theo loại, độ khó).
import React, { useState } from 'react';
import type { BlueprintFormValues, InterviewBlueprint } from '../types';
import { difficultyMatrixTotal, emptyBlueprintForm, toBlueprintForm } from '../types';
import type { RoleLevelOption } from '../hooks/useRoleLevelOptions';

interface BlueprintFormModalProps {
  isOpen: boolean;
  item: InterviewBlueprint | null;
  roles: RoleLevelOption[];
  levels: RoleLevelOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: BlueprintFormValues) => void;
}

const inputClass =
  'w-full border border-line rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25';

export const BlueprintFormModal: React.FC<BlueprintFormModalProps> = ({
  isOpen,
  item,
  roles,
  levels,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [values, setValues] = useState<BlueprintFormValues>(() => (item ? toBlueprintForm(item) : emptyBlueprintForm()));

  if (!isOpen) return null;

  const total = difficultyMatrixTotal(values.difficultyMatrix);
  const matrixMismatch = total !== values.questionCount;

  const setDifficulty = (tier: 1 | 2 | 3 | 4 | 5, value: number) =>
    setValues((v) => ({ ...v, difficultyMatrix: { ...v.difficultyMatrix, [tier]: value } }));

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-xl mx-4 p-6">
        <h2 className="text-lg font-bold text-fg mb-4">{item ? `Sửa Blueprint "${item.name}"` : 'Tạo Blueprint mới'}</h2>

        <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
          <div>
            <label className="text-xs font-semibold text-fg-muted">Tên Blueprint</label>
            <input
              className={inputClass}
              value={values.name}
              onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-fg-muted">Role</label>
              <select
                className={inputClass}
                value={values.roleId}
                onChange={(e) => setValues((v) => ({ ...v, roleId: e.target.value }))}
              >
                <option value="">— Chọn role —</option>
                {roles.map((role) => (
                  <option key={role._id} value={role._id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">Level</label>
              <select
                className={inputClass}
                value={values.levelId}
                onChange={(e) => setValues((v) => ({ ...v, levelId: e.target.value }))}
              >
                <option value="">— Chọn level —</option>
                {levels.map((level) => (
                  <option key={level._id} value={level._id}>
                    {level.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted">Tổng số câu hỏi / phiên</label>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={values.questionCount}
              onChange={(e) => setValues((v) => ({ ...v, questionCount: Number(e.target.value) }))}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted">
              Phân phối độ khó (mục tiêu, tổng phải bằng số câu hỏi — hiện tại: {total}/{values.questionCount}
              {matrixMismatch && <span className="text-red-600"> — không khớp</span>})
            </label>
            <div className="grid grid-cols-5 gap-2 mt-1">
              {([1, 2, 3, 4, 5] as const).map((tier) => (
                <div key={tier}>
                  <span className="text-[10px] text-fg-subtle">Bậc {tier}</span>
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={values.difficultyMatrix[tier]}
                    onChange={(e) => setDifficulty(tier, Number(e.target.value))}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-fg-muted">Độ phủ tech tối thiểu (0-1)</label>
              <input
                type="number"
                step={0.05}
                min={0}
                max={1}
                className={inputClass}
                value={values.minTechCoverage}
                onChange={(e) => setValues((v) => ({ ...v, minTechCoverage: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">Cooldown tái lặp (phiên)</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={values.recencyCooldownSessions}
                onChange={(e) => setValues((v) => ({ ...v, recencyCooldownSessions: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">Ngân sách AI probe</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={values.probeBudget}
                onChange={(e) => setValues((v) => ({ ...v, probeBudget: Number(e.target.value) }))}
              />
            </div>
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
            onClick={() => onSubmit(values)}
            disabled={isSubmitting || matrixMismatch || !values.roleId || !values.levelId}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </div>
    </div>
  );
};
