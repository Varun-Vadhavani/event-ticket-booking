/** Role assigned to an authenticated account by the backend. */
export type UserRole = 'user' | 'admin';

/** Public user profile returned by `/api/auth/register` and `/api/auth/me`. */
export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

/** Payload sent to `POST /api/auth/register`. */
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

/** Payload sent to `POST /api/auth/login`. */
export interface LoginPayload {
  email: string;
  password: string;
}

/** JWT response returned by `POST /api/auth/login`. */
export interface TokenResponse {
  access_token: string;
  token_type: string;
}

/** Event representation returned by `/api/events` endpoints. */
export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: string;
  seats_available: number;
}

/** Editable event fields shared by event creation and update payloads. */
export interface EventDetailsPayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number | string;
}

/** Payload sent to `POST /api/events` (Admin only). */
export interface EventCreatePayload extends EventDetailsPayload {
  seats_available: number;
}

/** Payload sent to `PUT /api/events/{event_id}` (Admin only). */
export type EventUpdatePayload = EventDetailsPayload;

/** Payload sent to `POST /api/events/{event_id}/add-seats` (Admin only). */
export interface AddSeatsPayload {
  seats: number;
}

/** Optional query parameters supported by `GET /api/events/search`. */
export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  date_from?: string;
  date_to?: string;
  min_price?: string;
  max_price?: string;
}

/** Booking lifecycle states enforced by the backend database check constraint. */
export type BookingStatus = 'confirmed' | 'cancelled';

/** Payload sent to `POST /api/events/{event_id}/book`. */
export interface BookingCreatePayload {
  tickets: number;
}

/** Booking record returned by `POST /api/events/{event_id}/book`. */
export interface Booking {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: string;
  booked_at: string;
  status: BookingStatus;
}

/** Enriched booking returned by `GET /api/bookings/me` and `POST /api/bookings/{id}/cancel`. */
export interface BookingDetail extends Booking {
  event: EventItem;
  can_cancel: boolean;
}
