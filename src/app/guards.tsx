import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { FullPageLoading } from '@/components/ui/feedback';
import { isStaff } from '@/lib/permissions';
import type { Role } from '@/types';

import { useAuth } from './use-auth';

/** Only signed-in users see the application shell. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <FullPageLoading />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user.status === 'INACTIVE') {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

/** Redirects signed-in users away from the login screen. */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) {
    return <FullPageLoading />;
  }
  // Once signed in, go back to the page the person first tried to open.
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  // Inactive accounts stay on the login screen (RequireAuth sends them back here).
  return user && user.status !== 'INACTIVE' ? <Navigate to={from} replace /> : <>{children}</>;
}

interface RequireRoleProps {
  roles: Role[];
  children: ReactNode;
}

/**
 * Route-level permission check. The backend enforces the same rules; this only
 * avoids showing pages the user cannot use.
 */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

/** Staff-only shorthand for operational routes. */
export function RequireStaff({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !isStaff(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
