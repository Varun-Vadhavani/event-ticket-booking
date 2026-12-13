import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as authContext from '../context/auth-context';
import type { AuthContextValue } from '../context/auth-context';
import type { User } from '../types/api';
import { AdminRoute, ProtectedRoute } from './RouteGuards';

const regularUser: User = {
  id: 1,
  name: 'Asha',
  email: 'asha@example.com',
  role: 'user',
};

const adminUser: User = {
  id: 2,
  name: 'Boss',
  email: 'admin@example.com',
  role: 'admin',
};

function mockAuthState(overrides: Partial<AuthContextValue>): void {
  vi.spyOn(authContext, 'useAuth').mockReturnValue({
    user: null,
    isAuthenticated: false,
    isAdmin: false,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  });
}

function renderRoutes(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<div>Events Dashboard</div>} />
          <Route path="/bookings" element={<div>My Bookings</div>} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<div>Admin Panel</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('RouteGuards', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows a loading state while session hydration is in progress', () => {
    mockAuthState({ isLoading: true });

    renderRoutes('/');

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
    expect(screen.queryByText('Events Dashboard')).not.toBeInTheDocument();
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
  });

  it('redirects anonymous users to /login for protected routes', () => {
    mockAuthState({ isAuthenticated: false, isLoading: false });

    renderRoutes('/bookings');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('My Bookings')).not.toBeInTheDocument();
  });

  it('allows authenticated users to access protected routes', () => {
    mockAuthState({ user: regularUser, isAuthenticated: true, isAdmin: false });

    renderRoutes('/bookings');

    expect(screen.getByText('My Bookings')).toBeInTheDocument();
  });

  it('redirects anonymous users to /login for admin routes', () => {
    mockAuthState({ isAuthenticated: false, isLoading: false });

    renderRoutes('/admin');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
  });

  it('redirects non-admin users away from admin routes to /', () => {
    mockAuthState({ user: regularUser, isAuthenticated: true, isAdmin: false });

    renderRoutes('/admin');

    expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
  });

  it('allows admin users to access admin routes', () => {
    mockAuthState({ user: adminUser, isAuthenticated: true, isAdmin: true });

    renderRoutes('/admin');

    expect(screen.getByText('Admin Panel')).toBeInTheDocument();
  });
});
