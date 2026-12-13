import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setAuthToken } from './client';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from './events';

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
  seats_available: 100,
};

describe('events API', () => {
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

  it('listEvents fetches upcoming events from /api/events', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([sampleEvent]));

    const result = await listEvents();

    expect(result).toEqual([sampleEvent]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events');
    expect(init?.method).toBeUndefined();
  });

  it('searchEvents omits blank filters and builds query parameters cleanly', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([sampleEvent]));

    const result = await searchEvents({
      name: '  rock ',
      venue: '',
      category: 'concert',
      date_from: undefined,
      min_price: '10',
      max_price: '   ',
    });

    expect(result).toEqual([sampleEvent]);
    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events/search?name=rock&category=concert&min_price=10');
  });

  it('searchEvents calls /api/events/search without a query string when all filters are blank', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));

    await searchEvents({ name: '', venue: '  ' });

    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events/search');
  });

  it('createEvent posts event details to /api/events', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(sampleEvent, 201));

    const payload = {
      event_code: 'CONC-001',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      starts_at: '2030-05-01T18:00:00Z',
      ticket_price: '25.00',
      seats_available: 100,
    };

    const result = await createEvent(payload);

    expect(result).toEqual(sampleEvent);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual(payload);
  });

  it('updateEvent sends PUT to /api/events/:id', async () => {
    const updated = { ...sampleEvent, name: 'Rock Night Reloaded' };
    fetchMock.mockResolvedValueOnce(jsonResponse(updated));

    const payload = {
      event_code: 'CONC-001',
      name: 'Rock Night Reloaded',
      venue: 'City Arena',
      category: 'concert',
      starts_at: '2030-05-01T18:00:00Z',
      ticket_price: '25.00',
    };

    const result = await updateEvent(1, payload);

    expect(result).toEqual(updated);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events/1');
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(init?.body as string)).toEqual(payload);
  });

  it('deleteEvent sends DELETE to /api/events/:id', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await deleteEvent(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events/1');
    expect(init?.method).toBe('DELETE');
  });

  it('addEventSeats posts seat count to /api/events/:id/add-seats', async () => {
    const expanded = { ...sampleEvent, seats_available: 150 };
    fetchMock.mockResolvedValueOnce(jsonResponse(expanded));

    const result = await addEventSeats(1, { seats: 50 });

    expect(result).toEqual(expanded);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/events/1/add-seats');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ seats: 50 });
  });
});
