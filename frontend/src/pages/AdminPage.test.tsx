import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../api/client';
import * as eventsApi from '../api/events';
import type { EventItem } from '../types/api';
import { AdminPage } from './AdminPage';

const existingEvent: EventItem = {
  id: 1,
  event_code: 'ROCK-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  starts_at: '2030-06-15T19:00:00Z',
  ticket_price: '25.00',
  seats_available: 100,
};

describe('AdminPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('creates a new event and adds it to the management list', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([]);
    const created: EventItem = {
      id: 2,
      event_code: 'PYCON-26',
      name: 'PyCon',
      venue: 'Convention Hall',
      category: 'conference',
      starts_at: '2030-08-10T10:00:00.000Z',
      ticket_price: '99.00',
      seats_available: 250,
    };
    const createSpy = vi.spyOn(eventsApi, 'createEvent').mockResolvedValueOnce(created);

    render(<AdminPage />);
    await screen.findByText(/no upcoming events/i);

    await user.type(screen.getByLabelText(/event code/i), 'PYCON-26');
    await user.type(screen.getByLabelText(/^name$/i), 'PyCon');
    await user.type(screen.getByLabelText(/venue/i), 'Convention Hall');
    await user.type(screen.getByLabelText(/category/i), 'conference');
    await user.type(screen.getByLabelText(/date & time/i), '2030-08-10T10:00');
    await user.type(screen.getByLabelText(/ticket price/i), '99');
    await user.type(screen.getByLabelText(/initial seats/i), '250');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          event_code: 'PYCON-26',
          name: 'PyCon',
          venue: 'Convention Hall',
          category: 'conference',
          ticket_price: '99',
          seats_available: 250,
        }),
      );
    });
    expect(await screen.findByText('PyCon')).toBeInTheDocument();
  });

  it('edits an existing event without sending seats_available', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([existingEvent]);
    const updated: EventItem = { ...existingEvent, name: 'Rock Night Reloaded' };
    const updateSpy = vi.spyOn(eventsApi, 'updateEvent').mockResolvedValueOnce(updated);

    render(<AdminPage />);
    await screen.findByText('Rock Night');

    await user.click(screen.getByRole('button', { name: /^edit$/i }));

    expect(screen.queryByLabelText(/initial seats/i)).not.toBeInTheDocument();
    const nameInput = screen.getByLabelText(/^name$/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Rock Night Reloaded');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          event_code: 'ROCK-01',
          name: 'Rock Night Reloaded',
        }),
      );
    });
    expect(await screen.findByText('Rock Night Reloaded')).toBeInTheDocument();
  });

  it('adds seats to an event and updates available seat count', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([existingEvent]);
    const addSeatsSpy = vi
      .spyOn(eventsApi, 'addEventSeats')
      .mockResolvedValueOnce({ ...existingEvent, seats_available: 150 });

    render(<AdminPage />);
    await screen.findByText('Rock Night');

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    await user.type(screen.getByLabelText(/seats to add/i), '50');
    await user.click(screen.getByRole('button', { name: /confirm seats/i }));

    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith(1, { seats: 50 });
    });
    expect(await screen.findByText(/150 seats/i)).toBeInTheDocument();
  });

  it('deletes an event and displays 409 error when event has bookings', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEvents').mockResolvedValueOnce([existingEvent]);
    const deleteSpy = vi
      .spyOn(eventsApi, 'deleteEvent')
      .mockRejectedValueOnce(new ApiError(409, 'Event has bookings and cannot be deleted'))
      .mockResolvedValueOnce(undefined);

    render(<AdminPage />);
    await screen.findByText('Rock Night');

    await user.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Event has bookings and cannot be deleted',
      );
    });
    expect(screen.getByText('Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText('Rock Night')).not.toBeInTheDocument();
  });
});
