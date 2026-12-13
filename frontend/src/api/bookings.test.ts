import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bookEvent, cancelBooking, listMyBookings } from './bookings';
import { setAuthToken } from './client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const sampleEvent = {
  id: 1,
  event_code: 'CONC-001',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  starts_at: '2030-05-01T18:00:00Z',
  ticket_price: '25.00',
  seats_available: 98,
};

const sampleBooking = {
  id: 10,
  user_id: 5,
  event_id: 1,
  tickets: 2,
  total_price: '50.00',
  booked_at: '2026-12-13T10:00:00Z',
  status: 'confirmed',
};

const sampleBookingDetail = {
  ...sampleBooking,
  event: sampleEvent,
  can_cancel: true,
};

describe('bookings API', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    setAuthToken('user-jwt');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('bookEvent posts ticket count to /api/events/:id/book', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(sampleBooking, 201));

    const result = await bookEvent(1, { tickets: 2 });

    expect(result).toEqual(sampleBooking);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events/1/book');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ tickets: 2 });
  });

  it('listMyBookings fetches current user bookings from /api/bookings/me', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([sampleBookingDetail]));

    const result = await listMyBookings();

    expect(result).toEqual([sampleBookingDetail]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/bookings/me');
    expect(init?.method).toBeUndefined();
  });

  it('cancelBooking posts to /api/bookings/:id/cancel and returns updated BookingDetail', async () => {
    const cancelled = {
      ...sampleBookingDetail,
      status: 'cancelled',
      can_cancel: false,
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(cancelled));

    const result = await cancelBooking(10);

    expect(result).toEqual(cancelled);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/bookings/10/cancel');
    expect(init?.method).toBe('POST');
  });
});
