import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './auth-context';
import { PageLoader } from '@/components/page-loader';

export function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    // The shell is not up yet, so this one centres on the whole viewport.
    return <PageLoader className="min-h-dvh" />;
  }

  if (!session) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
