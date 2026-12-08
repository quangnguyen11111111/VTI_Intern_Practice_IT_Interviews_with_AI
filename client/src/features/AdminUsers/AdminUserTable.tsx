// Tác dụng: Bảng danh sách người dùng kèm nút khoá / mở khoá.
import type { AdminUser } from './types';
import { useT } from '../../i18n/translate';

interface AdminUserTableProps {
  users: AdminUser[];
  isLoading: boolean;
  actionLoadingId: string | null;

  onLock: (user: AdminUser) => void;
  onUnlock: (user: AdminUser) => void;
}

export const AdminUserTable = ({
  users,
  isLoading,
  actionLoadingId,
  onLock,
  onUnlock
}: AdminUserTableProps) => {
  const { t } = useT();
  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-400/30 border-t-primary-600" />

          <p className="text-sm font-medium text-fg-muted">
            {t('admin.users.loading')}
          </p>
        </div>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-3">
          <svg
            className="h-8 w-8 text-fg-subtle"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 20h5V9H2v11h5m10 0H7m10 0v-2a3 3 0 0 0-3-3h-4a3 3 0 0 0-3 3v2m10 0H7m7-12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
            />
          </svg>
        </div>

        <h3 className="font-bold text-fg">
          {t('admin.users.empty')}
        </h3>

        <p className="mt-1 text-sm text-fg-muted">
          {t('admin.users.emptyHint')}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-175 border-collapse">
        <thead>
          <tr className="border-b border-line bg-surface-2">
            <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-fg-muted">
              {t('admin.users.col.user')}
            </th>

            <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-fg-muted">
              {t('admin.users.col.email')}
            </th>

            <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-fg-muted">
              {t('admin.users.col.role')}
            </th>

            <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-fg-muted">
              {t('admin.users.col.status')}
            </th>

            <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider text-fg-muted">
              {t('admin.users.col.action')}
            </th>
          </tr>
        </thead>

        <tbody>
          {users.map((user) => {
            const isActionLoading =
              actionLoadingId === user._id;

            return (
              <tr
                key={user._id}
                className="border-b border-line transition hover:bg-primary-500/15"
              >
                {/* Name */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/15 to-surface-3 font-bold text-primary-600">
                      {user.name.charAt(0).toUpperCase()}
                    </div>

                    <span className="font-semibold text-fg">
                      {user.name}
                    </span>
                  </div>
                </td>

                {/* Email */}
                <td className="px-6 py-4 text-sm text-fg-muted">
                  {user.email}
                </td>

                {/* Role */}
                <td className="px-6 py-4">
                  <span
                    className={
                      user.role === 'ADMIN'
                        ? 'inline-flex rounded-full bg-primary-500/15 px-3 py-1 text-xs font-bold text-primary-700'
                        : 'inline-flex rounded-full bg-surface-3 px-3 py-1 text-xs font-bold text-fg-muted'
                    }
                  >
                    {user.role}
                  </span>
                </td>

                {/* Status */}
                <td className="px-6 py-4">
                  <span
                    className={
                      user.status === 'ACTIVE'
                        ? 'inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700'
                        : 'inline-flex rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-700'
                    }
                  >
                    {t(`admin.users.status.${user.status}`)}
                  </span>
                </td>

                {/* Action */}
                <td className="px-6 py-4 text-right">
                  {user.status === 'ACTIVE' ? (
                    <button
                      type="button"
                      onClick={() => onLock(user)}
                      disabled={isActionLoading}
                      className="inline-flex min-w-22 items-center justify-center rounded-xl bg-red-500/15 px-4 py-2 text-sm font-bold text-red-700 transition hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isActionLoading
                        ? t('admin.processing')
                        : t('admin.users.lock')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUnlock(user)}
                      disabled={isActionLoading}
                      className="inline-flex min-w-22 items-center justify-center rounded-xl bg-primary-500/15 px-4 py-2 text-sm font-bold text-primary-600 transition hover:bg-primary-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isActionLoading
                        ? t('admin.processing')
                        : t('admin.users.unlock')}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};