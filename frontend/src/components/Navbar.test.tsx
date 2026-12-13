import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as authContext from '../context/auth-context';
import type { AuthContextValue } from '../context/auth-context';
import type { User } from '../types/api';
import { Navbar } from './Navbar';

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

function mockAuthState(overrides: Partial<AuthContextValue>): AuthContextValue {
  const value: AuthContextValue = {
    user: null,
    isAuthenticated: false,
    isAdmin: false,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };
  vi.spyOn(authContext, 'useAuth').mockReturnValue(value);
  return value;
}

function renderNavbar(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Navbar />
    </MemoryRouter>,
  );
}

describe('Navbar', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows Sign In and Register links when anonymous', () => {
    mockAuthState({ isAuthenticated: false });

    renderNavbar('/login');

    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /register/i })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /logout/i })).not.toBeInTheDocument();
  });

  it('shows Events, My Bookings, user name, and Logout for regular users without Admin link', async () => {
    const user = userEvent.setup();
    const { logout } = mockAuthState({
      user: regularUser,
      isAuthenticated: true,
      isAdmin: false,
    });

    renderNavbar('/');

    expect(screen.getByRole('link', { name: /^events$/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /my bookings/i })).toHaveAttribute('href', '/bookings');
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    expect(screen.getByText('Asha')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /logout/i }));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('shows the Admin link and admin badge for admin users', () => {
    mockAuthState({
      user: adminUser,
      isAuthenticated: true,
      isAdmin: true,
    });

    renderNavbar('/admin');

    expect(screen.getByRole('link', { name: /^events$/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /my bookings/i })).toHaveAttribute('href', '/bookings');
    expect(screen.getByRole('link', { name: /^admin$/i })).toHaveAttribute('href', '/admin');
    expect(screen.getByText('Boss')).toBeInTheDocument();
  });
});
