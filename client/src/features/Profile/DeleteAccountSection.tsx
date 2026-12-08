// Tác dụng: Khối "Xoá tài khoản" trên trang hồ sơ (M3): giải thích dữ liệu nào bị xoá, bắt xác nhận lại bằng mật
//   khẩu (tài khoản email) hoặc gõ cụm "XOA TAI KHOAN" (tài khoản Google), gọi DELETE /profile rồi đăng xuất.
import { useState } from 'react';
import { deleteAccount } from '../../auth/apiClient';
import { toApiError } from '../../auth/types';
import { useT } from '../../i18n/translate';

export const ACCOUNT_DELETION_CONFIRMATION = 'XOA TAI KHOAN';

interface Props {
  onDeleted: () => void;
}

export function DeleteAccountSection({ onDeleted }: Props) {
  const { t, tRich } = useT();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canSubmit = password.length > 0 || confirmation.trim().toUpperCase() === ACCOUNT_DELETION_CONFIRMATION;

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteAccount({
        ...(password ? { password } : {}),
        ...(confirmation.trim() ? { confirmation: confirmation.trim() } : {}),
      });
      onDeleted();
    } catch (err) {
      setError(toApiError(err).message);
      setIsDeleting(false);
    }
  };

  return (
    <section
      className="mt-6 overflow-hidden rounded-3xl border border-red-400/40 bg-surface p-6 shadow-xl shadow-forest-900/10 sm:p-8"
      aria-labelledby="delete-account-title"
    >
      <h2 id="delete-account-title" className="text-xl font-bold text-red-700">{t('profile.delete.title')}</h2>
      <p className="mt-1 text-sm text-fg-muted">
        {t('profile.delete.description')}
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 inline-flex items-center justify-center rounded-xl border border-red-400/40 bg-red-500/15 px-5 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-500/25"
        >
          {t('profile.delete.open')}
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-semibold text-fg-soft">
            {t('profile.delete.password')}
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm"
            />
          </label>
          <label className="block text-sm font-semibold text-fg-soft">
            {tRich('profile.delete.confirmation', { phrase: <code className="font-mono">{ACCOUNT_DELETION_CONFIRMATION}</code> })}
            <input
              type="text"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={!canSubmit || isDeleting}
              className="inline-flex items-center justify-center rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? t('profile.delete.deleting') : t('profile.delete.submit')}
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); setPassword(''); setConfirmation(''); setError(null); }}
              disabled={isDeleting}
              className="inline-flex items-center justify-center rounded-xl border border-line px-5 py-2.5 text-sm font-bold text-fg-soft"
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
