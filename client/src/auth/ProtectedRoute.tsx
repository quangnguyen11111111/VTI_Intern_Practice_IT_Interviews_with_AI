// Tác dụng: `ProtectedRoute` (kiểm tra đăng nhập + `allowedRoles`) và `GuestRoute`.
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from './types';
import { useAuthStore } from './authStore';
import { canAccess, roleLanding } from './routePolicy';
import { useT } from '../i18n/translate';

const BootstrapPending = () => {
  const { t } = useT();
  return <div role="status" aria-live="polite">{t('auth.verifying')}</div>;
};

export function ProtectedRoute({ allowedRoles }: { allowedRoles: Role[] }) {
  const { user, bootstrapStatus } = useAuthStore();
  const location = useLocation();

  if (bootstrapStatus !== 'ready') return <BootstrapPending />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!canAccess(user.role, allowedRoles)) {
    return <Navigate to={roleLanding(user.role)} replace />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { user, bootstrapStatus } = useAuthStore();

  if (bootstrapStatus !== 'ready') return <BootstrapPending />;
  if (user) return <Navigate to={roleLanding(user.role)} replace />;
  return <Outlet />;
}
