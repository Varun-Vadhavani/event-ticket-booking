import { useState, type SubmitEvent } from 'react';

import { bookEvent } from '../api/bookings';
import type { Booking, EventItem } from '../types/api';

interface BookModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: (booking: Booking, event: EventItem) => void;
}

interface BookModalContentProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking, event: EventItem) => void;
}

function BookModalContent({ event, onClose, onBooked }: BookModalContentProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedTickets = Number(ticketsInput);
  const isValidWholeCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.seats_available;
  const totalPrice = (
    (Number.isFinite(parsedTickets) && parsedTickets > 0 ? parsedTickets : 0) *
    Number(event.ticket_price)
  ).toFixed(2);

  async function handleSubmit(submitEvent: SubmitEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setError(null);

    if (!isValidWholeCount) {
      setError(`Enter a whole number between 1 and ${event.seats_available}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await bookEvent(event.id, { tickets: parsedTickets });
      onBooked(booking, event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="book-modal-title" className="text-xl font-bold text-slate-900">
              Reserve Seats
            </h2>
            <p className="mt-0.5 text-sm font-medium text-indigo-600">{event.name}</p>
            <p className="text-xs text-slate-500">
              {event.venue} · {new Date(event.starts_at).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ticket-count" className="block text-sm font-medium text-slate-700">
              Tickets (available: {event.seats_available})
            </label>
            <input
              id="ticket-count"
              type="number"
              min={1}
              max={event.seats_available}
              step={1}
              required
              value={ticketsInput}
              onChange={(e) => setTicketsInput(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800">
            <span className="text-slate-600">
              ${Number(event.ticket_price).toFixed(2)} per ticket
            </span>
            <span data-testid="total-price" className="text-base font-bold text-slate-900">
              Total: ${totalPrice}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Modal dialog allowing a user to choose ticket quantity and confirm a booking. */
export function BookModal({ event, onClose, onBooked }: BookModalProps) {
  if (!event) {
    return null;
  }

  return <BookModalContent key={event.id} event={event} onClose={onClose} onBooked={onBooked} />;
}
