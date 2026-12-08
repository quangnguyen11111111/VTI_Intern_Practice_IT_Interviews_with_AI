// Tác dụng: Bảng danh sách câu hỏi trong ngân hàng câu hỏi.
import React from 'react';
import type { QuestionBankItem } from '../types';
import { useT } from '../../../i18n/translate';

interface QuestionBankTableProps {
  items: QuestionBankItem[];
  loading: boolean;
  onEdit: (item: QuestionBankItem) => void;
  onReview: (item: QuestionBankItem) => void;
  onPublish: (item: QuestionBankItem) => void;
  onRetire: (item: QuestionBankItem) => void;
}

const statusBadgeClass: Record<QuestionBankItem['status'], string> = {
  DRAFT: 'bg-surface-3 text-fg-muted',
  IN_REVIEW: 'bg-amber-500/15 text-amber-700',
  PUBLISHED: 'bg-green-500/15 text-green-700',
  RETIRED: 'bg-red-500/15 text-red-700',
};

export const QuestionBankTable: React.FC<QuestionBankTableProps> = ({
  items,
  loading,
  onEdit,
  onReview,
  onPublish,
  onRetire,
}) => {
  const { t } = useT();
  if (loading) return <div className="py-10 text-center text-fg-muted">{t('common.loading')}</div>;
  if (items.length === 0) return <div className="py-10 text-center text-fg-muted">{t('admin.qb.empty')}</div>;

  return (
    <div className="bg-surface rounded-lg shadow-sm border border-line overflow-x-auto">
      <table className="min-w-full divide-y divide-line text-sm">
        <thead className="bg-surface-2">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.col.code')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.qb.col.contentEn')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.qb.col.type')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.qb.col.difficulty')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.qb.col.source')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.status')}</th>
            <th className="px-4 py-3 text-right font-semibold text-fg-muted">{t('admin.col.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => (
            <tr key={item._id} className="hover:bg-surface-2">
              <td className="px-4 py-3 font-mono text-xs text-fg-soft">{item.code}</td>
              <td className="px-4 py-3 text-fg max-w-sm truncate" title={item.content.en}>
                {item.content.en}
              </td>
              <td className="px-4 py-3 text-fg-muted">{item.type}</td>
              <td className="px-4 py-3 text-fg-muted">{item.difficulty}/5</td>
              <td className="px-4 py-3 text-fg-muted">{item.source}</td>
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
                      className="px-3 py-1.5 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
                    >
                      {t('admin.edit')}
                    </button>
                    <button
                      onClick={() => onReview(item)}
                      className="px-3 py-1.5 text-xs font-medium text-amber-700 border border-amber-400/40 rounded-md hover:bg-amber-500/15"
                    >
                      {t('admin.qb.aiReview')}
                    </button>
                    <button
                      onClick={() => onPublish(item)}
                      className="px-3 py-1.5 text-xs font-medium text-green-700 border border-green-400/40 rounded-md hover:bg-green-500/15"
                    >
                      {t('admin.qb.publish')}
                    </button>
                  </>
                )}
                {item.status === 'PUBLISHED' && (
                  <button
                    onClick={() => onRetire(item)}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-400/40 rounded-md hover:bg-red-500/15"
                  >
                    {t('admin.qb.retire')}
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
