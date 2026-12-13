import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as authApi from '../api/auth';
import * as client from '../api/client';
import type { User } from '../types/api';
import { AuthProvider } from './AuthContext';
import { useAuth } from './auth-context';

const regularUser: User = {
  id: 1,
  name: 'Asha',
  email: 'asha@example.com',
  role: 'user',
};

const adminUser: User = {
  id: 2,
  name: 'Admin',
  email: 'admin@example.com',
  role: 'admin',
};

function AuthHarness() {
  const { user, isAuthenticated, isAdmin, isLoading, login, register, logout } = useAuth();

  if (isLoading) {
    return <div>loading</div>;
  }

  return (
    <div>
      <div data-testid="auth-state">
        {isAuthenticated ? `${user?.name}:${user?.role}:${String(isAdmin)}` : 'anonymous'}
      </div>
      <button
        type="button"
        onClick={() => {
          void login({ email: 'asha@example.com', password: 'strongpass123' });
        }}
      >
        Login
      </button>
      <button
        type="button"
        onClick={() => {
          void register({
            name: 'Asha',
            email: 'asha@example.com',
            password: 'strongpass123',
          });
        }}
      >
        Register
      </button>
      <button type="button" onClick={logout}>
        Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
    client.setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('starts anonymous without fetching /api/auth/me when no token is stored', async () => {
    const meSpy = vi.spyOn(authApi, 'fetchCurrentUser');

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    expect(meSpy).not.toHaveBeenCalled();
  });

  it('hydrates the current user on mount when a stored token exists', async () => {
    client.setAuthToken('saved-jwt');
    vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValueOnce(adminUser);

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('Admin:admin:true');
    });
  });

  it('clears an invalid stored token when startup hydration fails', async () => {
    client.setAuthToken('bad-jwt');
    vi.spyOn(authApi, 'fetchCurrentUser').mockRejectedValueOnce(new client.ApiError(401, 'Expired'));

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    expect(client.getAuthToken()).toBeNull();
  });

  it('stores the token and loads user profile on login, then clears both on logout', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'loginUser').mockResolvedValueOnce({
      access_token: 'fresh-jwt',
      token_type: 'bearer',
    });
    vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValueOnce(regularUser);

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });

    await user.click(screen.getByRole('button', { name: 'Login' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('Asha:user:false');
    });
    expect(client.getAuthToken()).toBe('fresh-jwt');

    await user.click(screen.getByRole('button', { name: 'Logout' }));

    expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    expect(client.getAuthToken()).toBeNull();
  });

  it('registers and automatically logs the new user in', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'registerUser').mockResolvedValueOnce(regularUser);
    const loginSpy = vi.spyOn(authApi, 'loginUser').mockResolvedValueOnce({
      access_token: 'reg-jwt',
      token_type: 'bearer',
    });
    vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValueOnce(regularUser);

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });

    await user.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('Asha:user:false');
    });
    expect(registerSpy).toHaveBeenCalledWith({
      name: 'Asha',
      email: 'asha@example.com',
      password: 'strongpass123',
    });
    expect(loginSpy).toHaveBeenCalledWith({
      email: 'asha@example.com',
      password: 'strongpass123',
    });
  });

  it('logs the user out when a subsequent API call hits 401 unauthorized', async () => {
    client.setAuthToken('active-jwt');
    vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValueOnce(regularUser);
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Not authenticated' }), { status: 401 }),
      ),
    );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('Asha:user:false');
    });

    await expect(client.apiRequest('/api/events')).rejects.toThrow('Not authenticated');

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    vi.unstubAllGlobals();
  });

  it('throws a clear error when useAuth is used outside AuthProvider', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<AuthHarness />)).toThrow('useAuth must be used within an AuthProvider');

    errorSpy.mockRestore();
  });
});
