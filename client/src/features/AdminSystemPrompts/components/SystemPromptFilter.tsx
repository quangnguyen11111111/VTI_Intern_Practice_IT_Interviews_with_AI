// Tác dụng: Thanh lọc system prompt (loại, ngôn ngữ, trạng thái).
import React from 'react';
import type { PromptType, PromptLanguage, PromptStatus } from '../types';
import { useT } from '../../../i18n/translate';

interface SystemPromptFilterProps {
  filters: {
    type?: PromptType | '';
    language?: PromptLanguage | '';
    status?: PromptStatus | '';
  };
  onFilterChange: (key: string, value: string) => void;
}

export const SystemPromptFilter: React.FC<SystemPromptFilterProps> = ({ filters, onFilterChange }) => {
  const { t } = useT();
  return (
    <div className="flex flex-wrap gap-4 mb-6 bg-surface p-4 rounded-lg shadow-sm border border-line">
      <div className="flex flex-col">
        <label className="text-sm font-medium text-fg-soft mb-1">{t('admin.prompts.type')}</label>
        <select
          value={filters.type || ''}
          onChange={(e) => onFilterChange('type', e.target.value)}
          className="border border-line-strong rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">{t('admin.prompts.allTypes')}</option>
          <option value="GENERATION">GENERATION</option>
          <option value="EVALUATION">EVALUATION</option>
          <option value="LEARNING_PATH">LEARNING_PATH</option>
        </select>
      </div>

      <div className="flex flex-col">
        <label className="text-sm font-medium text-fg-soft mb-1">{t('admin.prompts.language')}</label>
        <select
          value={filters.language || ''}
          onChange={(e) => onFilterChange('language', e.target.value)}
          className="border border-line-strong rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">{t('admin.prompts.allLanguages')}</option>
          <option value="EN">EN</option>
          <option value="VI">VI</option>
        </select>
      </div>

      <div className="flex flex-col">
        <label className="text-sm font-medium text-fg-soft mb-1">{t('admin.prompts.status')}</label>
        <select
          value={filters.status || ''}
          onChange={(e) => onFilterChange('status', e.target.value)}
          className="border border-line-strong rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">{t('admin.prompts.allStatuses')}</option>
          <option value="DRAFT">DRAFT</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>
    </div>
  );
};
