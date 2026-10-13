import React from 'react';
import type { TaxonomyItem, TaxonomyResource } from '../types';

interface TaxonomyTableProps {
  resource: TaxonomyResource;
  items: TaxonomyItem[];
  loading: boolean;
  onEdit: (item: TaxonomyItem) => void;
  onDelete: (item: TaxonomyItem) => void;
}

export const TaxonomyTable: React.FC<TaxonomyTableProps> = ({ resource, items, loading, onEdit, onDelete }) => {
  if (loading) {
    return <div className="py-10 text-center text-slate-500">Đang tải dữ liệu...</div>;
  }

  if (items.length === 0) {
    return <div className="py-10 text-center text-slate-500">Chưa có bản ghi nào.</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-100 overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Mã</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Tên</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Mô tả</th>
            {resource === 'technologies' && (
              <th className="px-4 py-3 text-left font-semibold text-slate-600">Role liên quan</th>
            )}
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Trạng thái</th>
            <th className="px-4 py-3 text-right font-semibold text-slate-600">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((item) => (
            <tr key={item._id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs text-slate-700">{item.code}</td>
              <td className="px-4 py-3 text-slate-800">{item.name}</td>
              <td className="px-4 py-3 text-slate-500 max-w-xs truncate" title={item.description}>
                {item.description || '—'}
              </td>
              {resource === 'technologies' && (
                <td className="px-4 py-3 text-slate-600">
                  {(item.roles ?? []).map((role) => role.name).join(', ') || '—'}
                </td>
              )}
              <td className="px-4 py-3">
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                    item.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {item.status}
                </span>
              </td>
              <td className="px-4 py-3 text-right space-x-2">
                <button
                  onClick={() => onEdit(item)}
                  className="px-3 py-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-50"
                >
                  Sửa
                </button>
                {item.status === 'ACTIVE' && (
                  <button
                    onClick={() => onDelete(item)}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50"
                  >
                    Xoá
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
