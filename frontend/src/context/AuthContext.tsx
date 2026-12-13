import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { fetchCurrentUser, loginUser, registerUser } from '../api/auth';
import { clearAuthToken, getAuthToken, setAuthToken, setUnauthorizedHandler } from '../api/client';
import type { LoginPayload, RegisterPayload, User } from '../types/api';
import { AuthContext, type AuthContextValue } from './auth-context';

/** Provides authenticated user state, role flags, and auth actions to the app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => getAuthToken() !== null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthToken();
      setUser(null);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    let active = true;
    fetchCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        clearAuthToken();
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const { access_token } = await loginUser(payload);
    setAuthToken(access_token);
    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      clearAuthToken();
      setUser(null);
      throw error;
    }
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      await registerUser(payload);
      return login({ email: payload.email, password: payload.password });
    },
    [login],
  );

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
  }, []);

  const value: AuthContextValue = {
    user,
    isAuthenticated: user !== null,
    isAdmin: user?.role === 'admin',
    isLoading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
