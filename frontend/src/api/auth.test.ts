import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, loginUser, registerUser } from './auth';
import { setAuthToken } from './client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('auth API', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('registerUser posts registration payload to /api/auth/register', async () => {
    const createdUser = {
      id: 1,
      name: 'Asha',
      email: 'asha@example.com',
      role: 'user',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(createdUser, 201));

    const result = await registerUser({
      name: 'Asha',
      email: 'asha@example.com',
      password: 'strongpass123',
    });

    expect(result).toEqual(createdUser);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/auth/register');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({
      name: 'Asha',
      email: 'asha@example.com',
      password: 'strongpass123',
    });
  });

  it('loginUser posts credentials to /api/auth/login and returns the token response', async () => {
    const tokenPayload = { access_token: 'jwt-abc', token_type: 'bearer' };
    fetchMock.mockResolvedValueOnce(jsonResponse(tokenPayload));

    const result = await loginUser({
      email: 'asha@example.com',
      password: 'strongpass123',
    });

    expect(result).toEqual(tokenPayload);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/auth/login');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({
      email: 'asha@example.com',
      password: 'strongpass123',
    });
  });

  it('fetchCurrentUser requests /api/auth/me with the stored Bearer token', async () => {
    const user = {
      id: 2,
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
    };
    setAuthToken('admin-jwt');
    fetchMock.mockResolvedValueOnce(jsonResponse(user));

    const result = await fetchCurrentUser();

    expect(result).toEqual(user);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/auth/me');
    expect(init?.method).toBeUndefined();
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer admin-jwt');
  });
});
