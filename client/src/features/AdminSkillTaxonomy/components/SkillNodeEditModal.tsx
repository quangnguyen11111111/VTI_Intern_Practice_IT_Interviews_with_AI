import React, { useEffect, useState } from 'react';
import type { SkillNode, UpdateSkillNodeDto } from '../types';

interface SkillNodeEditModalProps {
  isOpen: boolean;
  node: SkillNode | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: UpdateSkillNodeDto) => Promise<void>;
}

export const SkillNodeEditModal: React.FC<SkillNodeEditModalProps> = ({
  isOpen,
  node,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [aliasesText, setAliasesText] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameVi, setNameVi] = useState('');

  useEffect(() => {
    if (node) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAliasesText(node.aliases.join(', '));
      setNameEn(node.name.en);
      setNameVi(node.name.vi);
    }
  }, [node]);

  if (!isOpen || !node) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const aliases = aliasesText
      .split(',')
      .map((alias) => alias.trim())
      .filter(Boolean);

    await onSubmit({
      name: { en: nameEn.trim(), vi: nameVi.trim() },
      aliases,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-1">Sửa SkillNode: {node.code}</h2>
        <p className="text-sm text-slate-500 mb-4">Chỉnh tên và danh sách alias (phân tách bằng dấu phẩy).</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tên (EN)</label>
              <input
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tên (VI)</label>
              <input
                value={nameVi}
                onChange={(e) => setNameVi(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Alias (phân tách bằng dấu phẩy)</label>
            <textarea
              value={aliasesText}
              onChange={(e) => setAliasesText(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
