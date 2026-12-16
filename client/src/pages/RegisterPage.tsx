// Tác dụng: Trang đăng ký tài khoản.
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthForm } from '../features/AuthForms/AuthForm';
import { GoogleSignInButton } from '../features/AuthForms/GoogleSignInButton';
import { registerSchema, type RegisterInput } from '../auth/schemas';
import { register } from '../auth/apiClient';
import { setAccessToken, setSessionHint } from '../auth/session';
import { useAuthStore } from '../auth/authStore';
import { roleLanding } from '../auth/routePolicy';
import { toApiError, type ApiError, type AuthResponse } from '../auth/types';
import { useT } from '../i18n/translate';

export function RegisterPage() {
  const { t, tRich } = useT();
  const navigate = useNavigate();
  const [error, setError] = useState<ApiError | null>(null);

  const handleAuthSuccess = (result: AuthResponse) => {
    setAccessToken(result.tokens.accessToken);
    setSessionHint(true); // M7: refresh token da nam trong cookie HttpOnly
    useAuthStore.getState().setUser(result.user);
    navigate(roleLanding(result.user.role), { replace: true });
  };

  return (
    <div className="relative flex min-h-screen items-center overflow-hidden bg-canvas px-4 py-8 selection:bg-primary-500 selection:text-white sm:px-6 sm:py-12">
      <div className="absolute -left-16 top-0 h-72 w-72 rounded-full bg-accent-300 opacity-40 mix-blend-multiply blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-16 top-8 h-72 w-72 rounded-full bg-primary-500/25 opacity-40 mix-blend-multiply blur-3xl animate-blob animation-delay-2000" aria-hidden="true" />
      <div className="absolute -bottom-20 left-1/3 h-72 w-72 rounded-full bg-primary-300 opacity-40 mix-blend-multiply blur-3xl animate-blob animation-delay-4000" aria-hidden="true" />

      <main className="relative z-10 mx-auto w-full max-w-md" aria-labelledby="register-title">
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-fg-muted transition hover:bg-surface/70 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/15"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {t('auth.backHome')}
        </Link>

        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface/80 p-7 shadow-xl shadow-forest-900/10 backdrop-blur-xl sm:p-9">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary-300 to-transparent" aria-hidden="true" />

          <header className="mb-7 text-center">
            <div className="mb-4 inline-flex rounded-2xl border border-primary-400/30 bg-primary-500/15 p-3 shadow-sm">
              <svg className="h-8 w-8 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </div>
            <h1 id="register-title" className="text-3xl font-extrabold tracking-tight text-fg">{t('auth.register.title')}</h1>
            <p className="mt-2 text-sm font-medium text-fg-muted">{t('auth.register.subtitle')}</p>
          </header>

          <AuthForm<RegisterInput>
            schema={registerSchema}
            fields={[
              { name: 'fullName', label: t('auth.fullName'), type: 'text', autoComplete: 'name' },
              { name: 'email', label: t('auth.email'), type: 'email', autoComplete: 'email' },
              { name: 'password', label: t('auth.password'), type: 'password', autoComplete: 'new-password' },
              { name: 'confirmPassword', label: t('auth.confirmPasswordRegister'), type: 'password', autoComplete: 'new-password' },
            ]}
            submitLabel={t('auth.register.submit')}
            serverError={error}
            onSubmit={async (values) => {
              setError(null);
              try {
                const result = await register({
                  email: values.email,
                  password: values.password,
                  fullName: values.fullName,
                });
                handleAuthSuccess(result);
              } catch (requestError) {
                const apiError = toApiError(requestError);
                setError(apiError);
                throw apiError;
              }
            }}
          />

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-line" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface/80 px-3 font-semibold text-fg-subtle">{t('auth.or')}</span>
            </div>
          </div>

          <GoogleSignInButton
            mode="signup"
            onSuccess={handleAuthSuccess}
            onError={(err) => setError(err)}
          />

          {/* PRIVACY-1: dan toi chinh sach truoc khi tao tai khoan (ap dung ca dang ky Google). */}
          <p className="mt-4 text-center text-xs text-fg-subtle">
            {tRich('privacy.registerNotice', {
              policy: (
                <Link to="/privacy" target="_blank" rel="noopener" className="font-semibold text-primary-600 hover:underline">
                  {t('privacy.link')}
                </Link>
              ),
            })}
          </p>

          <p className="mt-6 border-t border-line pt-6 text-center text-sm font-medium text-fg-muted">
            {t('auth.register.hasAccount')}{' '}
            <Link to="/login" className="font-bold text-primary-600 transition hover:text-fg-muted hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30">
              {t('auth.register.loginLink')}
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
