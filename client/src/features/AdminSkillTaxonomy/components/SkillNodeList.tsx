// Tác dụng: Danh sách kỹ năng trong cây kỹ năng.
import React from 'react';
import type { SkillNode } from '../types';
import { useT } from '../../../i18n/translate';

interface SkillNodeListProps {
  skillNodes: SkillNode[];
  loading: boolean;
  onEdit: (node: SkillNode) => void;
  onApprove: (node: SkillNode) => void;
}

const statusBadge: Record<string, string> = {
  ACTIVE: 'bg-green-500/15 text-green-700',
  PENDING_REVIEW: 'bg-amber-500/15 text-amber-700',
  INACTIVE: 'bg-surface-3 text-fg-muted',
};

export const SkillNodeList: React.FC<SkillNodeListProps> = ({ skillNodes, loading, onEdit, onApprove }) => {
  const { t } = useT();
  if (loading) {
    return <div className="py-10 text-center text-fg-muted">{t('admin.skills.loading')}</div>;
  }

  if (skillNodes.length === 0) {
    return <div className="py-10 text-center text-fg-muted">{t('admin.skills.empty')}</div>;
  }

  return (
    <div className="bg-surface rounded-lg shadow-sm border border-line overflow-x-auto">
      <table className="min-w-full divide-y divide-line text-sm">
        <thead className="bg-surface-2">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.col.code')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.name')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.skills.col.kind')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.skills.col.alias')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.catalog.status')}</th>
            <th className="px-4 py-3 text-left font-semibold text-fg-muted">{t('admin.skills.col.proposed')}</th>
            <th className="px-4 py-3 text-right font-semibold text-fg-muted">{t('admin.col.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {skillNodes.map((node) => (
            <tr key={node._id} className="hover:bg-surface-2">
              <td className="px-4 py-3 font-mono text-xs text-fg-soft">{node.code}</td>
              <td className="px-4 py-3 text-fg">
                {node.name.en}
                <span className="block text-xs text-fg-subtle">{node.name.vi}</span>
              </td>
              <td className="px-4 py-3 text-fg-muted">{node.kind}</td>
              <td className="px-4 py-3 text-fg-muted max-w-xs truncate" title={node.aliases.join(', ')}>
                {node.aliases.join(', ')}
              </td>
              <td className="px-4 py-3">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadge[node.status]}`}>
                  {node.status}
                </span>
              </td>
              <td className="px-4 py-3 text-fg-muted">{node.proposedCount}</td>
              <td className="px-4 py-3 text-right space-x-2">
                <button
                  onClick={() => onEdit(node)}
                  className="px-3 py-1.5 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
                >
                  {t('admin.skills.editAlias')}
                </button>
                {node.status === 'PENDING_REVIEW' && (
                  <button
                    onClick={() => onApprove(node)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700"
                  >
                    {t('admin.skills.approve')}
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
