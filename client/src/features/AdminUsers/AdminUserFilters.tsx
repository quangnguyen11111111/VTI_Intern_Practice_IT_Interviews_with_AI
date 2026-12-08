// Tác dụng: Thanh lọc danh sách người dùng (vai trò, trạng thái, từ khoá).
import type { UserStatus } from './types';
import { useT } from '../../i18n/translate';

interface AdminUserFiltersProps {
  search: string;
  status: UserStatus | undefined;

  onSearchChange: (value: string) => void;

  onStatusChange: (
    value: UserStatus | undefined
  ) => void;
}

export const AdminUserFilters = ({
  search,
  status,
  onSearchChange,
  onStatusChange
}: AdminUserFiltersProps) => {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-4 md:flex-row">
      {/* Search */}
      <div className="flex-1">
        <label
          htmlFor="user-search"
          className="mb-2 block text-sm font-semibold text-fg-soft"
        >
          {t('admin.users.search')}
        </label>

        <div className="relative">
          <svg
            className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-fg-subtle"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="m21 21-4.35-4.35m2.35-5.15a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z"
            />
          </svg>

          <input
            id="user-search"
            type="text"
            placeholder={t('admin.users.searchPlaceholder')}
            value={search}
            onChange={(event) =>
              onSearchChange(event.target.value)
            }
            className="w-full rounded-xl border border-line bg-surface py-3 pl-12 pr-4 text-fg outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-500/25"
          />
        </div>
      </div>

      {/* Status filter */}
      <div className="w-full md:w-52">
        <label
          htmlFor="user-status"
          className="mb-2 block text-sm font-semibold text-fg-soft"
        >
          {t('admin.users.status')}
        </label>

        <select
          id="user-status"
          value={status ?? ''}
          onChange={(event) => {
            const value = event.target.value;

            if (
              value === 'ACTIVE' ||
              value === 'LOCKED'
            ) {
              onStatusChange(value);
            } else {
              onStatusChange(undefined);
            }
          }}
          className="w-full cursor-pointer rounded-xl border border-line bg-surface px-4 py-3 text-fg-soft outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-500/25"
        >
          <option value="">
            {t('admin.users.allStatuses')}
          </option>

          <option value="ACTIVE">
            {t('admin.users.status.ACTIVE')}
          </option>

          <option value="LOCKED">
            {t('admin.users.status.LOCKED')}
          </option>
        </select>
      </div>
    </div>
  );
};