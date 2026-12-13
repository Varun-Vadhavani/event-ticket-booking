import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { cancelBooking, listMyBookings } from '../api/bookings';
import type { BookingDetail } from '../types/api';

/** Page displaying the signed-in user's bookings and allowing eligible cancellations. */
export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    listMyBookings()
      .then((data) => {
        if (active) {
          setBookings(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load your bookings.');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCancel(bookingId: number) {
    setError(null);
    setSuccessMessage(null);
    setCancellingId(bookingId);
    try {
      const updated = await cancelBooking(bookingId);
      setBookings((prev) => prev.map((item) => (item.id === bookingId ? updated : item)));
      setSuccessMessage('Booking cancelled and seats returned.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          My Bookings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your confirmed tickets and cancel upcoming reservations if needed.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {successMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500"
        >
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">You have no bookings yet.</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isCancelled = booking.status === 'cancelled';
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        isCancelled
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {booking.event.event_code}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">{booking.event.name}</h2>
                  <p className="text-sm text-slate-600">
                    {booking.event.venue} · {new Date(booking.event.starts_at).toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-500">
                    Booked on {new Date(booking.booked_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-medium text-slate-700">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      ${Number(booking.total_price).toFixed(2)}
                    </p>
                  </div>

                  {booking.can_cancel && (
                    <button
                      type="button"
                      disabled={isCancelling}
                      onClick={() => void handleCancel(booking.id)}
                      className="rounded-lg border border-red-300 px-3.5 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isCancelling ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
