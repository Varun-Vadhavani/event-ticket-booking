import { useEffect, useState, type SubmitEvent } from 'react';

import { addEventSeats, createEvent, deleteEvent, listEvents, updateEvent } from '../api/events';
import type { EventDetailsPayload, EventItem } from '../types/api';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const INITIAL_FORM: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  ticketPrice: '',
  seatsAvailable: '',
};

function toLocalDateTimeInput(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toDetailsPayload(form: EventFormState): EventDetailsPayload {
  return {
    event_code: form.eventCode.trim(),
    name: form.name.trim(),
    venue: form.venue.trim(),
    category: form.category.trim(),
    starts_at: new Date(form.startsAt).toISOString(),
    ticket_price: form.ticketPrice.trim(),
  };
}

/** Admin dashboard for creating, editing, adding seats to, and deleting events. */
export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [form, setForm] = useState<EventFormState>(INITIAL_FORM);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [seatTargetId, setSeatTargetId] = useState<number | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listEvents()
      .then((data) => {
        if (active) {
          setEvents(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load events.');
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

  function updateField<K extends keyof EventFormState>(field: K, value: EventFormState[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function startEditing(eventItem: EventItem) {
    setError(null);
    setSuccessMessage(null);
    setEditingEventId(eventItem.id);
    setForm({
      eventCode: eventItem.event_code,
      name: eventItem.name,
      venue: eventItem.venue,
      category: eventItem.category,
      startsAt: toLocalDateTimeInput(eventItem.starts_at),
      ticketPrice: eventItem.ticket_price,
      seatsAvailable: '',
    });
  }

  function cancelEditing() {
    setEditingEventId(null);
    setForm(INITIAL_FORM);
  }

  async function handleFormSubmit(submitEvent: SubmitEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const details = toDetailsPayload(form);
      if (editingEventId !== null) {
        const updated = await updateEvent(editingEventId, details);
        setEvents((prev) => prev.map((item) => (item.id === editingEventId ? updated : item)));
        setEditingEventId(null);
        setForm(INITIAL_FORM);
        setSuccessMessage(`Updated "${updated.name}".`);
      } else {
        const created = await createEvent({
          ...details,
          seats_available: Number(form.seatsAvailable),
        });
        setEvents((prev) => [...prev, created]);
        setForm(INITIAL_FORM);
        setSuccessMessage(`Created "${created.name}".`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAddSeats(eventId: number) {
    setError(null);
    setSuccessMessage(null);
    const parsedSeats = Number(seatsToAdd);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setError('Enter a whole number of seats (at least 1).');
      return;
    }

    try {
      const updated = await addEventSeats(eventId, { seats: parsedSeats });
      setEvents((prev) => prev.map((item) => (item.id === eventId ? updated : item)));
      setSeatTargetId(null);
      setSeatsToAdd('');
      setSuccessMessage(`Added ${parsedSeats} seats to "${updated.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add seats.');
    }
  }

  async function handleDelete(eventItem: EventItem) {
    setError(null);
    setSuccessMessage(null);
    try {
      await deleteEvent(eventItem.id);
      setEvents((prev) => prev.filter((item) => item.id !== eventItem.id));
      if (editingEventId === eventItem.id) {
        cancelEditing();
      }
      setSuccessMessage(`Deleted "${eventItem.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete event.');
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Admin Event Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create new events, update details, add seat inventory, or remove unbooked events.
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {editingEventId !== null ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingEventId !== null && (
            <button
              type="button"
              onClick={cancelEditing}
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleFormSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-event-code" className="block text-xs font-medium text-slate-700">
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              value={form.eventCode}
              onChange={(e) => updateField('eventCode', e.target.value)}
              placeholder="CONC-001"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-name" className="block text-xs font-medium text-slate-700">
              Name
            </label>
            <input
              id="admin-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Rock Night"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              required
              value={form.venue}
              onChange={(e) => updateField('venue', e.target.value)}
              placeholder="City Arena"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <input
              id="admin-category"
              type="text"
              required
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              placeholder="concert"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-starts-at" className="block text-xs font-medium text-slate-700">
              Date & Time
            </label>
            <input
              id="admin-starts-at"
              type="datetime-local"
              required
              value={form.startsAt}
              onChange={(e) => updateField('startsAt', e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-price" className="block text-xs font-medium text-slate-700">
              Ticket Price ($)
            </label>
            <input
              id="admin-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.ticketPrice}
              onChange={(e) => updateField('ticketPrice', e.target.value)}
              placeholder="25.00"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {editingEventId === null && (
            <div>
              <label htmlFor="admin-seats" className="block text-xs font-medium text-slate-700">
                Initial Seats
              </label>
              <input
                id="admin-seats"
                type="number"
                min="0"
                step="1"
                required
                value={form.seatsAvailable}
                onChange={(e) => updateField('seatsAvailable', e.target.value)}
                placeholder="100"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-end sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? 'Saving...'
                : editingEventId !== null
                  ? 'Save Changes'
                  : 'Create Event'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Manage Upcoming Events</h2>

        {isLoading ? (
          <div
            role="status"
            className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"
          >
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No upcoming events yet. Create one above to get started.
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        {item.event_code}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-700">
                        {item.category}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {item.seats_available} seats
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{item.name}</h3>
                    <p className="text-xs text-slate-600">
                      {item.venue} · {new Date(item.starts_at).toLocaleString()} · $
                      {Number(item.ticket_price).toFixed(2)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditing(item)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSeatTargetId(seatTargetId === item.id ? null : item.id);
                        setSeatsToAdd('');
                      }}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Add Seats
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {seatTargetId === item.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <label
                      htmlFor={`add-seats-${item.id}`}
                      className="text-xs font-medium text-slate-700"
                    >
                      Seats to add
                    </label>
                    <input
                      id={`add-seats-${item.id}`}
                      type="number"
                      min="1"
                      step="1"
                      value={seatsToAdd}
                      onChange={(e) => setSeatsToAdd(e.target.value)}
                      placeholder="50"
                      className="w-28 rounded-lg border border-slate-300 px-2.5 py-1 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddSeats(item.id)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Confirm Seats
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
