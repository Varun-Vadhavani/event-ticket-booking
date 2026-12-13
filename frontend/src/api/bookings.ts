import { apiRequest } from './client';
import type { Booking, BookingCreatePayload, BookingDetail } from '../types/api';

/** Book one or more tickets for an upcoming event. */
export function bookEvent(eventId: number, payload: BookingCreatePayload): Promise<Booking> {
  return apiRequest<Booking>(`/api/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Fetch all bookings belonging to the currently logged-in user. */
export function listMyBookings(): Promise<BookingDetail[]> {
  return apiRequest<BookingDetail[]>('/api/bookings/me');
}

/** Cancel one of the logged-in user's bookings and return its seats. */
export function cancelBooking(bookingId: number): Promise<BookingDetail> {
  return apiRequest<BookingDetail>(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
}
