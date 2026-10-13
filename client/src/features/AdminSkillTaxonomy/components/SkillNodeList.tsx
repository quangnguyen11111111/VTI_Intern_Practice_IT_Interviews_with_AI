import React from 'react';
import type { SkillNode } from '../types';

interface SkillNodeListProps {
  skillNodes: SkillNode[];
  loading: boolean;
  onEdit: (node: SkillNode) => void;
  onApprove: (node: SkillNode) => void;
}

const statusBadge: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-700',
  PENDING_REVIEW: 'bg-amber-100 text-amber-700',
  INACTIVE: 'bg-slate-100 text-slate-500',
};

export const SkillNodeList: React.FC<SkillNodeListProps> = ({ skillNodes, loading, onEdit, onApprove }) => {
  if (loading) {
    return <div className="py-10 text-center text-slate-500">Đang tải danh sách SkillNode...</div>;
  }

  if (skillNodes.length === 0) {
    return <div className="py-10 text-center text-slate-500">Không có SkillNode phù hợp với bộ lọc.</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-100 overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Mã</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Tên</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Loại</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Alias</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Trạng thái</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Đề xuất</th>
            <th className="px-4 py-3 text-right font-semibold text-slate-600">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {skillNodes.map((node) => (
            <tr key={node._id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs text-slate-700">{node.code}</td>
              <td className="px-4 py-3 text-slate-800">
                {node.name.en}
                <span className="block text-xs text-slate-400">{node.name.vi}</span>
              </td>
              <td className="px-4 py-3 text-slate-600">{node.kind}</td>
              <td className="px-4 py-3 text-slate-600 max-w-xs truncate" title={node.aliases.join(', ')}>
                {node.aliases.join(', ')}
              </td>
              <td className="px-4 py-3">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadge[node.status]}`}>
                  {node.status}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600">{node.proposedCount}</td>
              <td className="px-4 py-3 text-right space-x-2">
                <button
                  onClick={() => onEdit(node)}
                  className="px-3 py-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-50"
                >
                  Sửa alias
                </button>
                {node.status === 'PENDING_REVIEW' && (
                  <button
                    onClick={() => onApprove(node)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
                  >
                    Duyệt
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
