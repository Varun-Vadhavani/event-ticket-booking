import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../api/client';
import * as authContext from '../context/auth-context';
import type { AuthContextValue } from '../context/auth-context';
import type { User } from '../types/api';
import { LoginPage } from './LoginPage';

const sampleUser: User = {
  id: 1,
  name: 'Asha',
  email: 'asha@example.com',
  role: 'user',
};

function mockAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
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

function renderLoginPage(initialEntry: string | { pathname: string; state?: unknown } = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<div>Register Page</div>} />
        <Route path="/" element={<div>Events Dashboard</div>} />
        <Route path="/bookings" element={<div>My Bookings</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('submits credentials and redirects to / on success', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValueOnce(sampleUser);
    mockAuth({ login });

    renderLoginPage();

    await user.type(screen.getByLabelText(/email/i), '  asha@example.com  ');
    await user.type(screen.getByLabelText(/password/i), 'strongpass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith({
        email: 'asha@example.com',
        password: 'strongpass123',
      });
    });
    expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
  });

  it('redirects back to the original protected route when state.from is present', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValueOnce(sampleUser);
    mockAuth({ login });

    renderLoginPage({ pathname: '/login', state: { from: { pathname: '/bookings' } } });

    await user.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/password/i), 'strongpass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('My Bookings')).toBeInTheDocument();
    });
  });

  it('displays the API error message when login fails', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockRejectedValueOnce(new ApiError(401, 'Invalid email or password'));
    mockAuth({ login });

    renderLoginPage();

    await user.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
  });

  it('redirects immediately if the user is already authenticated', () => {
    mockAuth({ user: sampleUser, isAuthenticated: true });

    renderLoginPage();

    expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
  });
});
