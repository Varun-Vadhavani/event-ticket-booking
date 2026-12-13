const DEFAULT_API_BASE_URL = 'http://localhost:8000';
const TOKEN_STORAGE_KEY = 'auth_token';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = (rawBaseUrl?.trim() || DEFAULT_API_BASE_URL).replace(/\/+$/, '');

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Error raised when the backend responds with a non-2xx HTTP status. */
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

/** Register a callback invoked whenever any request receives 401 Unauthorized. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

interface ValidationErrorItem {
  msg?: unknown;
}

interface FastApiErrorBody {
  detail?: unknown;
}

function formatErrorDetail(detail: unknown): string | null {
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item: ValidationErrorItem) => (typeof item?.msg === 'string' ? item.msg : null))
      .filter((msg): msg is string => msg !== null);
    if (messages.length > 0) {
      return messages.join('; ');
    }
  }
  return null;
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as FastApiErrorBody;
    const formatted = formatErrorDetail(body?.detail);
    if (formatted) {
      return formatted;
    }
  } catch {
    // Response had no valid JSON body; fall back to HTTP status text below.
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

/**
 * Send an HTTP request to the backend API with automatic JWT auth and FastAPI error parsing.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const message = await extractErrorMessage(response);
    if (response.status === 401) {
      clearAuthToken();
      unauthorizedHandler?.();
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
