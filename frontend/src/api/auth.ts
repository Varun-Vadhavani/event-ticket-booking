import { apiRequest } from './client';
import type { LoginPayload, RegisterPayload, TokenResponse, User } from '../types/api';

/** Register a new regular user account. */
export function registerUser(payload: RegisterPayload): Promise<User> {
  return apiRequest<User>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Exchange email and password for a JWT access token. */
export function loginUser(payload: LoginPayload): Promise<TokenResponse> {
  return apiRequest<TokenResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Load the currently authenticated user's profile from the JWT. */
export function fetchCurrentUser(): Promise<User> {
  return apiRequest<User>('/api/auth/me');
}
