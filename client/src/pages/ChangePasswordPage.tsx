// Tác dụng: Trang đổi mật khẩu.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { changePasswordSchema, type ChangePasswordInput } from '../auth/schemas';
import { changePassword } from '../auth/apiClient';
import { clearSession } from '../auth/session';
import { authBridge } from '../auth/authStore';
import { toApiError, type ApiError } from '../auth/types';
import { PasswordInput } from '../features/AuthForms/PasswordInput';
import { useT } from '../i18n/translate';

export function ChangePasswordPage() {
  const { t, tKey } = useT();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<ApiError | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordInput) => {
    setServerError(null);
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      // Clear local session and redirect to login
      clearSession();
      authBridge.clearAuth();
      navigate('/login', {
        replace: true,
        state: { message: t('auth.change.successRelogin') },
      });
    } catch (err) {
      const apiError = toApiError(err);
      setServerError(apiError);
      if (apiError.fieldErrors) {
        for (const [field, message] of Object.entries(apiError.fieldErrors)) {
          if (field === 'currentPassword' || field === 'newPassword' || field === 'confirmPassword') {
            setError(field as keyof ChangePasswordInput, { message });
          }
        }
      }
    }
  };

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-xl">
        <Link
          to="/profile"
          className="mb-5 inline-flex items-center gap-2 rounded-lg px-2 py-1 font-semibold text-fg-muted transition hover:text-primary-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {t('auth.change.backToProfile')}
        </Link>

        <section
          className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xl shadow-forest-900/10"
          aria-labelledby="change-password-title"
        >
          <header className="bg-gradient-to-r from-primary-500/15 to-surface-2 px-6 py-8 text-center sm:text-left">
            <h1 id="change-password-title" className="text-3xl font-extrabold text-fg">
              {t('auth.change.title')}
            </h1>
            <p className="mt-1 text-fg-muted">
              {t('auth.change.subtitle')}
            </p>
          </header>

          <div className="p-6 sm:p-8">
            <form onSubmit={handleSubmit(onSubmit)} noValidate aria-busy={isSubmitting} className="space-y-5">
              {serverError?.message && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-start gap-3 rounded-xl border border-red-400/40 bg-red-500/15 p-4 text-sm font-medium text-red-700"
                >
                  <svg className="mt-0.5 h-5 w-5 shrink-0 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  {serverError.message}
                </div>
              )}

              <fieldset disabled={isSubmitting} className="space-y-5 disabled:opacity-90">
                <div>
                  <label htmlFor="currentPassword" className="block text-sm font-semibold text-fg-soft">
                    {t('auth.change.currentPassword')}
                  </label>
                  <PasswordInput
                    id="currentPassword"
                    visibilityLabel={t('auth.change.currentPassword')}
                    wrapperClassName="mt-1.5"
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.currentPassword)}
                    aria-describedby={errors.currentPassword ? 'currentPassword-error' : undefined}
                    className={`w-full rounded-xl border px-4 py-3 text-fg outline-none transition focus:ring-4 ${
                      errors.currentPassword
                        ? 'border-red-400/40 bg-red-500/15 focus:border-red-500 focus:ring-red-500/20'
                        : 'border-line bg-surface focus:border-primary-500 focus:ring-primary-500/25'
                    }`}
                    {...register('currentPassword')}
                  />
                  {errors.currentPassword?.message && (
                    <p id="currentPassword-error" role="alert" className="mt-1.5 text-sm text-red-700">
                      {tKey(errors.currentPassword.message)}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="newPassword" className="block text-sm font-semibold text-fg-soft">
                    {t('auth.reset.newPassword')}
                  </label>
                  <PasswordInput
                    id="newPassword"
                    visibilityLabel={t('auth.reset.newPassword')}
                    wrapperClassName="mt-1.5"
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.newPassword)}
                    aria-describedby={errors.newPassword ? 'newPassword-error' : undefined}
                    className={`w-full rounded-xl border px-4 py-3 text-fg outline-none transition focus:ring-4 ${
                      errors.newPassword
                        ? 'border-red-400/40 bg-red-500/15 focus:border-red-500 focus:ring-red-500/20'
                        : 'border-line bg-surface focus:border-primary-500 focus:ring-primary-500/25'
                    }`}
                    {...register('newPassword')}
                  />
                  {errors.newPassword?.message && (
                    <p id="newPassword-error" role="alert" className="mt-1.5 text-sm text-red-700">
                      {tKey(errors.newPassword.message)}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="block text-sm font-semibold text-fg-soft">
                    {t('auth.reset.confirmNewPassword')}
                  </label>
                  <PasswordInput
                    id="confirmPassword"
                    visibilityLabel={t('auth.reset.confirmNewPassword')}
                    wrapperClassName="mt-1.5"
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
                    className={`w-full rounded-xl border px-4 py-3 text-fg outline-none transition focus:ring-4 ${
                      errors.confirmPassword
                        ? 'border-red-400/40 bg-red-500/15 focus:border-red-500 focus:ring-red-500/20'
                        : 'border-line bg-surface focus:border-primary-500 focus:ring-primary-500/25'
                    }`}
                    {...register('confirmPassword')}
                  />
                  {errors.confirmPassword?.message && (
                    <p id="confirmPassword-error" role="alert" className="mt-1.5 text-sm text-red-700">
                      {tKey(errors.confirmPassword.message)}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-3 pt-3 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-primary-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-forest-900/10 transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {isSubmitting ? t('auth.change.saving') : t('auth.change.submit')}
                  </button>
                </div>
              </fieldset>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
