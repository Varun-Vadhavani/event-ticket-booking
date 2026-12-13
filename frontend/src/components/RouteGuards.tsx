import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../context/auth-context';

function RequireAccess({ requireAdmin }: { requireAdmin: boolean }) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        role="status"
        className="flex min-h-[40vh] items-center justify-center text-sm font-medium text-slate-600"
      >
        Loading session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

/** Route wrapper that redirects unauthenticated users to `/login`. */
export function ProtectedRoute() {
  return <RequireAccess requireAdmin={false} />;
}

/** Route wrapper that restricts nested routes to authenticated admin users. */
export function AdminRoute() {
  return <RequireAccess requireAdmin />;
}
