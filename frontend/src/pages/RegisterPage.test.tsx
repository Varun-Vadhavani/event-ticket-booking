import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../api/client';
import * as authContext from '../context/auth-context';
import type { AuthContextValue } from '../context/auth-context';
import type { User } from '../types/api';
import { RegisterPage } from './RegisterPage';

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

function renderRegisterPage() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/" element={<div>Events Dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RegisterPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('submits trimmed registration details and redirects to / on success', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValueOnce(sampleUser);
    mockAuth({ register });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/name/i), '  Asha  ');
    await user.type(screen.getByLabelText(/email/i), '  asha@example.com  ');
    await user.type(screen.getByLabelText(/password/i), 'strongpass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(register).toHaveBeenCalledWith({
        name: 'Asha',
        email: 'asha@example.com',
        password: 'strongpass123',
      });
    });
    expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
  });

  it('validates minimum password length before calling register', async () => {
    const user = userEvent.setup();
    const register = vi.fn();
    mockAuth({ register });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/name/i), 'Asha');
    await user.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(register).not.toHaveBeenCalled();
  });

  it('displays API error message when registration fails (e.g. duplicate email)', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockRejectedValueOnce(new ApiError(409, 'Email already registered'));
    mockAuth({ register });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/name/i), 'Asha');
    await user.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/password/i), 'strongpass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Email already registered');
    });
  });

  it('redirects immediately if the user is already authenticated', () => {
    mockAuth({ user: sampleUser, isAuthenticated: true });

    renderRegisterPage();

    expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
  });
});
