// Tác dụng: Bảng danh sách blueprint phỏng vấn.
import React from 'react';
import type { InterviewBlueprint } from '../types';
import type { RoleLevelOption } from '../hooks/useRoleLevelOptions';
import { useT } from '../../../i18n/translate';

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
  DRAFT: 'bg-surface-3 text-fg-muted',
  PUBLISHED: 'bg-green-500/15 text-green-700',
  ARCHIVED: 'bg-red-500/15 text-red-700',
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
  const { t } = useT();
  const nameOf = (list: RoleLevelOption[], id: string) => list.find((o) => o._id === id)?.name ?? id;

  if (loading) return <div className="py-10 text-center text-fg-muted">{t('common.loading')}</div>;
  if (items.length === 0) return <div className="py-10 text-center text-fg-muted">{t('admin.bp.empty')}</div>;

  return (
    <div className="bg-surface rounded-lg shadow-sm border border-line overflow-x-auto">
      <table className="min-w-full divide-y divide-line text-sm">
        <thead className="bg-surface-2">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.name')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.role')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.level')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.bp.col.count')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.status')}</th>
            <th className="px-4 py-3 text-right font-semibold text-fg-muted">{t('admin.col.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => (
            <tr key={item._id} className="hover:bg-surface-2">
              <td className="px-4 py-3 text-fg">{item.name}</td>
              <td className="px-4 py-3 text-fg-muted">{nameOf(roles, item.roleId)}</td>
              <td className="px-4 py-3 text-fg-muted">{nameOf(levels, item.levelId)}</td>
              <td className="px-4 py-3 text-fg-muted">{item.questionCount}</td>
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
                      className="px-3 py-1.5 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
                    >
                      {t('admin.edit')}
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
                    onClick={() => onArchive(item)}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-400/40 rounded-md hover:bg-red-500/15"
                  >
                    {t('admin.bp.archive')}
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
