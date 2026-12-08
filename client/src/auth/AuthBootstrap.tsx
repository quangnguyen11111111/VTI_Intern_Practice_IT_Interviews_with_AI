// Tác dụng: Khôi phục phiên khi tải trang (gọi refresh nếu tab đang có phiên; refresh token ở cookie HttpOnly).
import { useEffect, useRef, type ReactNode } from 'react';
import { refreshSession } from './apiClient';
import { hasSessionHint } from './session';
import { useAuthStore } from './authStore';
import { useT } from '../i18n/translate';

export function AuthBootstrap({ children }: { children: ReactNode }) {
  const { t } = useT();
  const status = useAuthStore((state) => state.bootstrapStatus);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || useAuthStore.getState().bootstrapStatus === 'ready') return;
    started.current = true;

    const run = async () => {
      useAuthStore.getState().setBootstrapStatus('loading');
      if (hasSessionHint()) {
        try {
          await refreshSession();
        } catch {
          // refreshSession owns fail-closed session and auth-state cleanup.
        }
      }
      useAuthStore.getState().setBootstrapStatus('ready');
    };

    void run();
  }, []);

  if (status !== 'ready') {
    return <div role="status" aria-live="polite">{t('auth.restoring')}</div>;
  }

  return <>{children}</>;
}
