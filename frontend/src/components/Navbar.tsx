import { Link, NavLink } from 'react-router-dom';

import { useAuth } from '../context/auth-context';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const base = 'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors';
  return isActive
    ? `${base} bg-indigo-50 text-indigo-700`
    : `${base} text-slate-600 hover:bg-slate-100 hover:text-slate-900`;
}

/** Top navigation bar adapting links to authentication state and user role. */
export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            EP
          </span>
          <span>EventPass</span>
        </Link>

        {isAuthenticated ? (
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <nav aria-label="Primary" className="flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </nav>

            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="text-sm font-medium text-slate-700">{user?.name}</span>
              {isAdmin && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  Admin
                </span>
              )}
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                Logout
              </button>
            </div>
          </div>
        ) : (
          <nav aria-label="Authentication" className="flex items-center gap-2">
            <NavLink to="/login" className={navLinkClass}>
              Sign In
            </NavLink>
            <NavLink
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
            >
              Register
            </NavLink>
          </nav>
        )}
      </div>
    </header>
  );
}
