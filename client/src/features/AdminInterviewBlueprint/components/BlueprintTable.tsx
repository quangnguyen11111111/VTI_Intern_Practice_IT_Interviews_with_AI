import React from 'react';
import type { InterviewBlueprint } from '../types';
import type { RoleLevelOption } from '../hooks/useRoleLevelOptions';

interface BlueprintTableProps {
  items: InterviewBlueprint[];
  roles: RoleLevelOption[];
  levels: RoleLevelOption[];
  loading: boolean;
  onEdit: (item: InterviewBlueprint) => void;
  onPublish: (item: InterviewBlueprint) => void;
  onArchive: (item: InterviewBlueprint) => void;
}

const statusBadgeClass: Record<InterviewBlueprint['status'], string> = {
  DRAFT: 'bg-slate-100 text-slate-600',
  PUBLISHED: 'bg-green-100 text-green-700',
  ARCHIVED: 'bg-red-100 text-red-600',
};

export const BlueprintTable: React.FC<BlueprintTableProps> = ({
  items,
  roles,
  levels,
  loading,
  onEdit,
  onPublish,
  onArchive,
}) => {
  const nameOf = (list: RoleLevelOption[], id: string) => list.find((o) => o._id === id)?.name ?? id;

  if (loading) return <div className="py-10 text-center text-slate-500">Đang tải dữ liệu...</div>;
  if (items.length === 0) return <div className="py-10 text-center text-slate-500">Chưa có Blueprint nào.</div>;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-100 overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Tên</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Role</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Level</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Số câu</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Trạng thái</th>
            <th className="px-4 py-3 text-right font-semibold text-slate-600">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((item) => (
            <tr key={item._id} className="hover:bg-slate-50">
              <td className="px-4 py-3 text-slate-800">{item.name}</td>
              <td className="px-4 py-3 text-slate-600">{nameOf(roles, item.roleId)}</td>
              <td className="px-4 py-3 text-slate-600">{nameOf(levels, item.levelId)}</td>
              <td className="px-4 py-3 text-slate-600">{item.questionCount}</td>
              <td className="px-4 py-3">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass[item.status]}`}>
                  {item.status}
                </span>
              </td>
              <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                {item.status === 'DRAFT' && (
                  <>
                    <button
                      onClick={() => onEdit(item)}
                      className="px-3 py-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-50"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => onPublish(item)}
                      className="px-3 py-1.5 text-xs font-medium text-green-600 border border-green-200 rounded-md hover:bg-green-50"
                    >
                      Publish
                    </button>
                  </>
                )}
                {item.status === 'PUBLISHED' && (
                  <button
                    onClick={() => onArchive(item)}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50"
                  >
                    Archive
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
