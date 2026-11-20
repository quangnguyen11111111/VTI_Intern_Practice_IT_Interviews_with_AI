// Tác dụng: Bảng danh sách vị trí / cấp độ / công nghệ.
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
    return <div className="py-10 text-center text-fg-muted">Đang tải dữ liệu...</div>;
  }

  if (items.length === 0) {
    return <div className="py-10 text-center text-fg-muted">Chưa có bản ghi nào.</div>;
  }

  return (
    <div className="bg-surface rounded-lg shadow-sm border border-line overflow-x-auto">
      <table className="min-w-full divide-y divide-line text-sm">
        <thead className="bg-surface-2">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">Mã</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">Tên</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">Mô tả</th>
            {resource === 'technologies' && (
              <th className="px-4 py-3 text-left font-semibold text-fg-muted">Role liên quan</th>
            )}
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">Trạng thái</th>
            <th className="px-4 py-3 text-right font-semibold text-fg-muted">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => (
            <tr key={item._id} className="hover:bg-surface-2">
              <td className="px-4 py-3 font-mono text-xs text-fg-soft">{item.code}</td>
              <td className="px-4 py-3 text-fg">{item.name}</td>
              <td className="px-4 py-3 text-fg-muted max-w-xs truncate" title={item.description}>
                {item.description || '—'}
              </td>
              {resource === 'technologies' && (
                <td className="px-4 py-3 text-fg-muted">
                  {(item.roles ?? []).map((role) => role.name).join(', ') || '—'}
                </td>
              )}
              <td className="px-4 py-3">
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                    item.status === 'ACTIVE' ? 'bg-green-500/15 text-green-700' : 'bg-surface-3 text-fg-muted'
                  }`}
                >
                  {item.status}
                </span>
              </td>
              <td className="px-4 py-3 text-right space-x-2">
                <button
                  onClick={() => onEdit(item)}
                  className="px-3 py-1.5 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
                >
                  Sửa
                </button>
                {item.status === 'ACTIVE' && (
                  <button
                    onClick={() => onDelete(item)}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-400/40 rounded-md hover:bg-red-500/15"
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
