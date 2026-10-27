import React from 'react';
import type { QuestionBankItem } from '../types';

interface QuestionBankTableProps {
  items: QuestionBankItem[];
  loading: boolean;
  onEdit: (item: QuestionBankItem) => void;
  onReview: (item: QuestionBankItem) => void;
  onPublish: (item: QuestionBankItem) => void;
  onRetire: (item: QuestionBankItem) => void;
}

const statusBadgeClass: Record<QuestionBankItem['status'], string> = {
  DRAFT: 'bg-slate-100 text-slate-600',
  IN_REVIEW: 'bg-amber-100 text-amber-700',
  PUBLISHED: 'bg-green-100 text-green-700',
  RETIRED: 'bg-red-100 text-red-600',
};

export const QuestionBankTable: React.FC<QuestionBankTableProps> = ({
  items,
  loading,
  onEdit,
  onReview,
  onPublish,
  onRetire,
}) => {
  if (loading) return <div className="py-10 text-center text-slate-500">Đang tải dữ liệu...</div>;
  if (items.length === 0) return <div className="py-10 text-center text-slate-500">Chưa có câu hỏi nào khớp bộ lọc.</div>;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-100 overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Mã</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Nội dung (EN)</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Loại</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Độ khó</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Nguồn</th>
            <th className="px-4 py-3 text-left font-semibold text-slate-600">Trạng thái</th>
            <th className="px-4 py-3 text-right font-semibold text-slate-600">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((item) => (
            <tr key={item._id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs text-slate-700">{item.code}</td>
              <td className="px-4 py-3 text-slate-800 max-w-sm truncate" title={item.content.en}>
                {item.content.en}
              </td>
              <td className="px-4 py-3 text-slate-600">{item.type}</td>
              <td className="px-4 py-3 text-slate-600">{item.difficulty}/5</td>
              <td className="px-4 py-3 text-slate-600">{item.source}</td>
              <td className="px-4 py-3">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass[item.status]}`}>
                  {item.status}
                </span>
              </td>
              <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                {(item.status === 'DRAFT' || item.status === 'IN_REVIEW') && (
                  <>
                    <button
                      onClick={() => onEdit(item)}
                      className="px-3 py-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-50"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => onReview(item)}
                      className="px-3 py-1.5 text-xs font-medium text-amber-600 border border-amber-200 rounded-md hover:bg-amber-50"
                    >
                      Kiểm duyệt AI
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
                    onClick={() => onRetire(item)}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50"
                  >
                    Retire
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
