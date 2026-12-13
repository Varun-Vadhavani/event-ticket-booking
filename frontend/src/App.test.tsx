import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as authApi from './api/auth';
import * as client from './api/client';
import * as eventsApi from './api/events';
import App from './App';
import type { User } from './types/api';

const regularUser: User = {
  id: 1,
  name: 'Asha',
  email: 'asha@example.com',
  role: 'user',
};

describe('App routing', () => {
  beforeEach(() => {
    localStorage.clear();
    client.setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('redirects anonymous visitors from / to the sign-in page', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /sign in to eventpass/i })).toBeInTheDocument();
  });

  it('renders the registration page at /register', async () => {
    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /create your account/i })).toBeInTheDocument();
  });

  it('renders Upcoming Events for an authenticated user at /', async () => {
    client.setAuthToken('valid-token');
    vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValueOnce(regularUser);
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([]);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });
});
