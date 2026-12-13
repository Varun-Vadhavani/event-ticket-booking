import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ApiError,
  apiRequest,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
  setUnauthorizedHandler,
} from './client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('apiRequest', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    setUnauthorizedHandler(null);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends requests to the configured API base URL and parses JSON responses', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ status: 'ok' }));

    const result = await apiRequest<{ status: string }>('/health');

    expect(result).toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/health');
    expect(init?.headers).toBeInstanceOf(Headers);
  });

  it('attaches the Bearer token when stored and omits it after clearing', async () => {
    setAuthToken('jwt-token-123');
    expect(getAuthToken()).toBe('jwt-token-123');

    fetchMock.mockResolvedValueOnce(jsonResponse({ id: 1 }));
    await apiRequest('/api/auth/me');

    const firstHeaders = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(firstHeaders.get('Authorization')).toBe('Bearer jwt-token-123');

    clearAuthToken();
    expect(getAuthToken()).toBeNull();

    fetchMock.mockResolvedValueOnce(jsonResponse({ status: 'ok' }));
    await apiRequest('/health');

    const secondHeaders = fetchMock.mock.calls[1][1]?.headers as Headers;
    expect(secondHeaders.has('Authorization')).toBe(false);
  });

  it('sets Content-Type application/json when sending a body', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ access_token: 'abc', token_type: 'bearer' }));

    await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'a@example.com', password: 'password123' }),
    });

    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('returns undefined on 204 No Content without parsing a JSON body', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    const result = await apiRequest<void>('/api/events/1', { method: 'DELETE' });

    expect(result).toBeUndefined();
  });

  it('throws ApiError with FastAPI detail message on 4xx/5xx responses', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ detail: 'Event code already exists' }, 409),
    );

    await expect(apiRequest('/api/events', { method: 'POST' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      message: 'Event code already exists',
    });
  });

  it('formats FastAPI 422 validation error arrays into a readable message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          detail: [
            { loc: ['body', 'tickets'], msg: 'Input should be greater than or equal to 1' },
          ],
        },
        422,
      ),
    );

    try {
      await apiRequest('/api/events/1/book', { method: 'POST' });
      expect.unreachable('Expected ApiError to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(422);
      expect(apiError.message).toContain('Input should be greater than or equal to 1');
    }
  });

  it('clears the stored token and triggers the unauthorized handler on 401', async () => {
    const onUnauthorized = vi.fn();
    setAuthToken('expired-token');
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: 'Not authenticated' }, 401));

    await expect(apiRequest('/api/events')).rejects.toMatchObject({
      status: 401,
      message: 'Not authenticated',
    });

    expect(getAuthToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
