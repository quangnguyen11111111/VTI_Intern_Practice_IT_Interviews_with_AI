// Tác dụng: Thanh lọc cây kỹ năng (loại, trạng thái, từ khoá).
import React from 'react';
import { SKILL_NODE_KINDS, type SkillNodeKind, type SkillNodeStatus } from '../types';
import { useT } from '../../../i18n/translate';

interface SkillNodeFilterProps {
  filters: { status?: SkillNodeStatus | ''; kind?: SkillNodeKind | ''; search?: string };
  onFilterChange: (key: 'status' | 'kind' | 'search', value: string) => void;
}

export const SkillNodeFilter: React.FC<SkillNodeFilterProps> = ({ filters, onFilterChange }) => {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center gap-3 mb-4 bg-surface p-4 rounded-lg shadow-sm border border-line">
      <input
        type="text"
        placeholder={t('admin.skills.searchPlaceholder')}
        value={filters.search ?? ''}
        onChange={(e) => onFilterChange('search', e.target.value)}
        className="flex-1 min-w-[200px] px-3 py-2 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
      />

      <select
        value={filters.status ?? ''}
        onChange={(e) => onFilterChange('status', e.target.value)}
        className="px-3 py-2 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <option value="">{t('admin.allStatuses')}</option>
        <option value="ACTIVE">ACTIVE</option>
        <option value="PENDING_REVIEW">PENDING_REVIEW</option>
        <option value="INACTIVE">INACTIVE</option>
      </select>

      <select
        value={filters.kind ?? ''}
        onChange={(e) => onFilterChange('kind', e.target.value)}
        className="px-3 py-2 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <option value="">{t('admin.allKinds')}</option>
        {SKILL_NODE_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {kind}
          </option>
        ))}
      </select>
    </div>
  );
};
