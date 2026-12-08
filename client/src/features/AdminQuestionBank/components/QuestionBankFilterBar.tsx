// Tác dụng: Thanh lọc câu hỏi (vị trí, cấp độ, loại, trạng thái, từ khoá).
import React from 'react';
import type { GetQuestionBankParams, QuestionBankItemStatus, QuestionBankItemType } from '../types';
import { QUESTION_BANK_STATUSES, QUESTION_BANK_TYPES } from '../types';
import type { TaxonomyOption } from '../hooks/useTaxonomyOptions';
import { useT } from '../../../i18n/translate';

interface QuestionBankFilterBarProps {
  filters: GetQuestionBankParams;
  roles: TaxonomyOption[];
  levels: TaxonomyOption[];
  technologies: TaxonomyOption[];
  onChange: (filters: GetQuestionBankParams) => void;
}

const selectClass =
  'border border-line rounded-md px-3 py-2 text-sm text-fg-soft bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/25';

export const QuestionBankFilterBar: React.FC<QuestionBankFilterBarProps> = ({
  filters,
  roles,
  levels,
  technologies,
  onChange,
}) => {
  const { t } = useT();
  const update = (patch: Partial<GetQuestionBankParams>) => onChange({ ...filters, ...patch, page: 1 });

  return (
    <div className="flex flex-wrap gap-2 mb-4">
      <input
        value={filters.search ?? ''}
        onChange={(e) => update({ search: e.target.value || undefined })}
        placeholder={t('admin.qb.searchPlaceholder')}
        className={`${selectClass} flex-1 min-w-[200px]`}
      />
      <select
        value={filters.status ?? ''}
        onChange={(e) => update({ status: (e.target.value || undefined) as QuestionBankItemStatus | undefined })}
        className={selectClass}
      >
        <option value="">{t('admin.allStatuses')}</option>
        {QUESTION_BANK_STATUSES.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
      <select
        value={filters.type ?? ''}
        onChange={(e) => update({ type: (e.target.value || undefined) as QuestionBankItemType | undefined })}
        className={selectClass}
      >
        <option value="">{t('admin.qb.allTypes')}</option>
        {QUESTION_BANK_TYPES.map((type) => (
          <option key={type} value={type}>
            {type}
          </option>
        ))}
      </select>
      <select
        value={filters.roleId ?? ''}
        onChange={(e) => update({ roleId: e.target.value || undefined })}
        className={selectClass}
      >
        <option value="">{t('admin.allRoles')}</option>
        {roles.map((role) => (
          <option key={role._id} value={role._id}>
            {role.name}
          </option>
        ))}
      </select>
      <select
        value={filters.levelId ?? ''}
        onChange={(e) => update({ levelId: e.target.value || undefined })}
        className={selectClass}
      >
        <option value="">{t('admin.allLevels')}</option>
        {levels.map((level) => (
          <option key={level._id} value={level._id}>
            {level.name}
          </option>
        ))}
      </select>
      <select
        value={filters.technologyId ?? ''}
        onChange={(e) => update({ technologyId: e.target.value || undefined })}
        className={selectClass}
      >
        <option value="">{t('admin.allTechnologies')}</option>
        {technologies.map((tech) => (
          <option key={tech._id} value={tech._id}>
            {tech.name}
          </option>
        ))}
      </select>
    </div>
  );
};
