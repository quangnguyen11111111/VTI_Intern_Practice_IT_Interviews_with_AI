// Tác dụng: Thanh lọc trang thống kê (vị trí, cấp độ, khoảng ngày).
import type { BaseEntity } from '../../services/api/interviewApi';
import type { AnalyticsFilters as AnalyticsFiltersType  } from './types';
import { useT } from '../../i18n/translate';

interface Props {
  filters: AnalyticsFiltersType;
  roles: BaseEntity[];
  levels: BaseEntity[];
  technologies: BaseEntity[];
  onChange: (next: Partial<AnalyticsFiltersType>) => void;
}

export const AnalyticsFilters = ({
  filters,
  roles,
  levels,
  technologies,
  onChange
}: Props) => {
  const { t } = useT();
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
      <label className="text-sm font-semibold text-fg-soft">
        {t('analytics.filter.role')}
        <select
          aria-label={t('analytics.filter.roleAria')}
          value={filters.role ?? ''}
          onChange={(e) =>
            onChange({ role: e.target.value || undefined })
          }
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
        >
          <option value="">{t('analytics.filter.allRoles')}</option>
          {roles.map((item) => (
            <option key={item._id} value={item._id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-semibold text-fg-soft">
        {t('analytics.filter.level')}
        <select
          aria-label={t('analytics.filter.levelAria')}
          value={filters.level ?? ''}
          onChange={(e) =>
            onChange({ level: e.target.value || undefined })
          }
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
        >
          <option value="">{t('analytics.filter.allLevels')}</option>
          {levels.map((item) => (
            <option key={item._id} value={item._id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-semibold text-fg-soft">
        {t('analytics.filter.technology')}
        <select
          aria-label={t('analytics.filter.technologyAria')}
          value={filters.technology ?? ''}
          onChange={(e) =>
            onChange({ technology: e.target.value || undefined })
          }
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
        >
          <option value="">{t('analytics.filter.allTechnologies')}</option>
          {technologies.map((item) => (
            <option key={item._id} value={item._id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-semibold text-fg-soft">
        {t('analytics.filter.from')}
        <input
          aria-label={t('analytics.filter.fromAria')}
          type="date"
          value={filters.from ?? ''}
          onChange={(e) =>
            onChange({ from: e.target.value || undefined })
          }
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
        />
      </label>

      <label className="text-sm font-semibold text-fg-soft">
        {t('analytics.filter.to')}
        <input
          aria-label={t('analytics.filter.toAria')}
          type="date"
          value={filters.to ?? ''}
          onChange={(e) =>
            onChange({ to: e.target.value || undefined })
          }
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
        />
      </label>
    </div>
  );
};
