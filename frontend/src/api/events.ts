import { apiRequest } from './client';
import type {
  AddSeatsPayload,
  EventCreatePayload,
  EventItem,
  EventSearchParams,
  EventUpdatePayload,
} from '../types/api';

function buildSearchQuery(filters: EventSearchParams): string {
  const params = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(filters)) {
    const trimmed = typeof rawValue === 'string' ? rawValue.trim() : '';
    if (trimmed) {
      params.set(key, trimmed);
    }
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Fetch all upcoming events sorted soonest-first. */
export function listEvents(): Promise<EventItem[]> {
  return apiRequest<EventItem[]>('/api/events');
}

/** Search upcoming events using optional non-blank filters. */
export function searchEvents(filters: EventSearchParams): Promise<EventItem[]> {
  return apiRequest<EventItem[]>(`/api/events/search${buildSearchQuery(filters)}`);
}

/** Create a new event (Admin only). */
export function createEvent(payload: EventCreatePayload): Promise<EventItem> {
  return apiRequest<EventItem>('/api/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Update an existing event's editable details (Admin only). */
export function updateEvent(eventId: number, payload: EventUpdatePayload): Promise<EventItem> {
  return apiRequest<EventItem>(`/api/events/${eventId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

/** Delete an event with no bookings (Admin only). */
export function deleteEvent(eventId: number): Promise<void> {
  return apiRequest<void>(`/api/events/${eventId}`, {
    method: 'DELETE',
  });
}

/** Atomically add seats to an existing event (Admin only). */
export function addEventSeats(eventId: number, payload: AddSeatsPayload): Promise<EventItem> {
  return apiRequest<EventItem>(`/api/events/${eventId}/add-seats`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
