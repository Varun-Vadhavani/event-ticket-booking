import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as bookingsApi from '../api/bookings';
import * as eventsApi from '../api/events';
import type { Booking, EventItem } from '../types/api';
import { EventsPage } from './EventsPage';

const upcomingEvent: EventItem = {
  id: 1,
  event_code: 'ROCK-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  starts_at: '2030-06-15T19:00:00Z',
  ticket_price: '25.00',
  seats_available: 10,
};

const soldOutEvent: EventItem = {
  id: 2,
  event_code: 'FULL-01',
  name: 'Sold Out Show',
  venue: 'Grand Hall',
  category: 'theatre',
  starts_at: '2030-07-01T19:00:00Z',
  ticket_price: '40.00',
  seats_available: 0,
};

const startedEvent: EventItem = {
  id: 3,
  event_code: 'PAST-01',
  name: 'Started Show',
  venue: 'Old Club',
  category: 'concert',
  starts_at: '2020-01-01T19:00:00Z',
  ticket_price: '15.00',
  seats_available: 5,
};

describe('EventsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads and displays upcoming events, disabling Book for sold-out or started events', async () => {
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([
      upcomingEvent,
      soldOutEvent,
      startedEvent,
    ]);

    render(<EventsPage />);

    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Show')).toBeInTheDocument();
    expect(screen.getByText('Started Show')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /^book$/i });
    expect(bookButtons).toHaveLength(3);
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();
  });

  it('searches events using filters and resets back to full list on Clear', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(eventsApi, 'listEvents')
      .mockResolvedValueOnce([upcomingEvent, soldOutEvent])
      .mockResolvedValueOnce([upcomingEvent, soldOutEvent]);
    const searchSpy = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValueOnce([upcomingEvent]);

    render(<EventsPage />);
    await screen.findByText('Sold Out Show');

    await user.type(screen.getByLabelText(/name/i), 'Rock');
    await user.type(screen.getByLabelText(/max price/i), '30');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Rock',
          max_price: '30',
        }),
      );
    });
    expect(screen.queryByText('Sold Out Show')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear/i }));

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('Sold Out Show')).toBeInTheDocument();
  });

  it('opens BookModal, books tickets, and updates remaining seats on the card', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([upcomingEvent]);
    const booking: Booking = {
      id: 99,
      user_id: 1,
      event_id: 1,
      tickets: 3,
      total_price: '75.00',
      booked_at: '2026-12-13T10:00:00Z',
      status: 'confirmed',
    };
    vi.spyOn(bookingsApi, 'bookEvent').mockResolvedValueOnce(booking);

    render(<EventsPage />);
    await screen.findByText('Rock Night');

    await user.click(screen.getByRole('button', { name: /^book$/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const ticketInput = screen.getByLabelText(/tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '3');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText(/booked 3 tickets for rock night/i)).toBeInTheDocument();
    expect(screen.getByText(/7 seats left/i)).toBeInTheDocument();
  });
});
