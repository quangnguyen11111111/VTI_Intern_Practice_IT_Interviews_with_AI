// Tác dụng: Hộp thoại xác nhận trước khi khoá / mở khoá tài khoản.
import type { AdminUser, UserAction } from './types';
import { useT } from '../../i18n/translate';

interface ConfirmActionModalProps {
  user: AdminUser | null;
  action: UserAction | null;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal = ({
  user,
  action,
  isLoading,
  onConfirm,
  onCancel
}: ConfirmActionModalProps) => {
  const { t } = useT();
  if (!user || !action) {
    return null;
  }

  const isLock = action === 'LOCK';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/40 px-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isLoading) {
          onCancel();
        }
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
      >
        <div className="flex items-start gap-4">
          <div
            className={
              isLock
                ? 'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-red-700'
                : 'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-500/15 text-primary-600'
            }
          >
            {isLock ? (
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16.5 10.5V7a4.5 4.5 0 0 0-9 0v3.5m-1.5 0h12a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 21H6a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 6 10.5Z"
                />
              </svg>
            ) : (
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 11V7a4 4 0 1 1 8 0v4m-9 0h10a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a1 1 0 0 1 1-1h1Z"
                />
              </svg>
            )}
          </div>

          <div>
            <h2
              id="confirm-action-title"
              className="text-xl font-extrabold text-fg"
            >
              {isLock
                ? t('admin.users.confirmLockTitle')
                : t('admin.users.confirmUnlockTitle')}
            </h2>

            <p className="mt-1 text-sm text-fg-muted">
              {isLock
                ? t('admin.users.confirmLockBody')
                : t('admin.users.confirmUnlockBody')}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl bg-surface-2 p-4">
          <p className="font-bold text-fg">
            {user.name}
          </p>

          <p className="mt-1 text-sm text-fg-muted">
            {user.email}
          </p>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-bold text-fg-soft transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={
              isLock
                ? 'inline-flex min-w-[100px] items-center justify-center rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60'
                : 'inline-flex min-w-[100px] items-center justify-center rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60'
            }
          >
            {isLoading
              ? t('admin.processing')
              : isLock
                ? t('admin.users.lockUser')
                : t('admin.users.unlockUser')}
          </button>
        </div>
      </div>
    </div>
  );
};