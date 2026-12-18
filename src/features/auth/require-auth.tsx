import { Navigate, Outlet, useLocation } from 'react-router';
import { Spinner } from 'rgf-ds';
import { useAuth } from './auth-context';
import { t } from '@/i18n';

export function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-2 text-muted-foreground">
        <Spinner />
        <span>{t('status.loading')}</span>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
