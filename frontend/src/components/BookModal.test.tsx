import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as bookingsApi from '../api/bookings';
import { ApiError } from '../api/client';
import type { Booking, EventItem } from '../types/api';
import { BookModal } from './BookModal';

const sampleEvent: EventItem = {
  id: 7,
  event_code: 'ROCK-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  starts_at: '2030-06-15T19:00:00Z',
  ticket_price: '25.50',
  seats_available: 4,
};

const sampleBooking: Booking = {
  id: 12,
  user_id: 1,
  event_id: 7,
  tickets: 3,
  total_price: '76.50',
  booked_at: '2026-12-13T10:00:00Z',
  status: 'confirmed',
};

describe('BookModal', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders nothing when event is null', () => {
    render(<BookModal event={null} onClose={vi.fn()} onBooked={vi.fn()} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('updates live total price as ticket count changes and submits booking', async () => {
    const user = userEvent.setup();
    const bookSpy = vi.spyOn(bookingsApi, 'bookEvent').mockResolvedValueOnce(sampleBooking);
    const onBooked = vi.fn();

    render(<BookModal event={sampleEvent} onClose={vi.fn()} onBooked={onBooked} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/rock night/i)).toBeInTheDocument();
    expect(screen.getByTestId('total-price')).toHaveTextContent('$25.50');

    const input = screen.getByLabelText(/tickets/i);
    await user.clear(input);
    await user.type(input, '3');

    expect(screen.getByTestId('total-price')).toHaveTextContent('$76.50');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith(7, { tickets: 3 });
    });
    expect(onBooked).toHaveBeenCalledWith(sampleBooking, sampleEvent);
  });

  it('displays API error message when booking fails (e.g. 409 conflict)', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'bookEvent').mockRejectedValueOnce(
      new ApiError(409, 'Not enough seats available'),
    );

    render(<BookModal event={sampleEvent} onClose={vi.fn()} onBooked={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Not enough seats available');
    });
  });

  it('calls onClose when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<BookModal event={sampleEvent} onClose={onClose} onBooked={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /cancel/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
