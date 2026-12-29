import type { Permission } from '@sajag/shared';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Loading } from '@/components/feedback';
import { useAuth } from '@/contexts/AuthContext';
import { NotFoundPage } from '@/pages/NotFoundPage';

/** Convenience only: the API checks every request itself. */
export function Protected({ permission }: { permission?: Permission }) {
  const { user, isLoading, can } = useAuth();
  const location = useLocation();
  if (isLoading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (permission && !can(permission)) return <NotFoundPage />;
  return <Outlet />;
}
