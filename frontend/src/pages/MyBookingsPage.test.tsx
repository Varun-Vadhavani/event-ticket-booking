import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as bookingsApi from '../api/bookings';
import { ApiError } from '../api/client';
import type { BookingDetail } from '../types/api';
import { MyBookingsPage } from './MyBookingsPage';

const cancellableBooking: BookingDetail = {
  id: 10,
  user_id: 1,
  event_id: 1,
  tickets: 2,
  total_price: '50.00',
  booked_at: '2026-12-13T10:00:00Z',
  status: 'confirmed',
  can_cancel: true,
  event: {
    id: 1,
    event_code: 'ROCK-01',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    starts_at: '2030-06-15T19:00:00Z',
    ticket_price: '25.00',
    seats_available: 98,
  },
};

const nonCancellableBooking: BookingDetail = {
  id: 11,
  user_id: 1,
  event_id: 2,
  tickets: 1,
  total_price: '40.00',
  booked_at: '2026-12-12T08:00:00Z',
  status: 'cancelled',
  can_cancel: false,
  event: {
    id: 2,
    event_code: 'JAZZ-01',
    name: 'Jazz Evening',
    venue: 'Blue Note',
    category: 'concert',
    starts_at: '2030-07-01T19:00:00Z',
    ticket_price: '40.00',
    seats_available: 50,
  },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <MyBookingsPage />
    </MemoryRouter>,
  );
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows empty state with link to events when user has no bookings', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValueOnce([]);

    renderPage();

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });

  it('lists bookings and renders Cancel button only when can_cancel is true', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValueOnce([
      cancellableBooking,
      nonCancellableBooking,
    ]);

    renderPage();

    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Jazz Evening')).toBeInTheDocument();
    expect(screen.getByText('$50.00')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('cancels a booking and updates its status in place', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValueOnce([cancellableBooking]);
    const cancelSpy = vi.spyOn(bookingsApi, 'cancelBooking').mockResolvedValueOnce({
      ...cancellableBooking,
      status: 'cancelled',
      can_cancel: false,
    });

    renderPage();

    const cancelButton = await screen.findByRole('button', { name: /cancel booking/i });
    await user.click(cancelButton);

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(10);
    });
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(screen.getByText(/^cancelled$/i)).toBeInTheDocument();
  });

  it('displays an error alert if cancellation fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValueOnce([cancellableBooking]);
    vi.spyOn(bookingsApi, 'cancelBooking').mockRejectedValueOnce(
      new ApiError(409, 'Event has already started'),
    );

    renderPage();

    await user.click(await screen.findByRole('button', { name: /cancel booking/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Event has already started');
    });
  });
});
