import { useCallback, useEffect, useState, type SubmitEvent } from 'react';

import { listEvents, searchEvents } from '../api/events';
import { BookModal } from '../components/BookModal';
import type { Booking, EventItem, EventSearchParams } from '../types/api';

interface FilterState {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}

const INITIAL_FILTERS: FilterState = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
};

const SUGGESTED_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

function toSearchParams(filters: FilterState): EventSearchParams {
  return {
    name: filters.name,
    venue: filters.venue,
    category: filters.category,
    date_from: filters.dateFrom ? new Date(`${filters.dateFrom}T00:00:00`).toISOString() : undefined,
    date_to: filters.dateTo ? new Date(`${filters.dateTo}T23:59:59.999`).toISOString() : undefined,
    min_price: filters.minPrice,
    max_price: filters.maxPrice,
  };
}

/** Upcoming events dashboard with multi-field search, filtering, and ticket booking. */
export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadUpcomingEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listEvents();
      setEvents(data);
      setNowMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load upcoming events.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listEvents()
      .then((data) => {
        if (active) {
          setEvents(data);
          setNowMs(Date.now());
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load upcoming events.');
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

  async function handleSearch(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage(null);
    setError(null);
    setIsLoading(true);
    try {
      const data = await searchEvents(toSearchParams(filters));
      setEvents(data);
      setNowMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search events.');
    } finally {
      setIsLoading(false);
    }
  }

  function handleClear() {
    setFilters(INITIAL_FILTERS);
    setSuccessMessage(null);
    void loadUpcomingEvents();
  }

  function handleBooked(booking: Booking, bookedEvent: EventItem) {
    setEvents((prev) =>
      prev.map((item) =>
        item.id === bookedEvent.id
          ? { ...item, seats_available: Math.max(0, item.seats_available - booking.tickets) }
          : item,
      ),
    );
    setSelectedEvent(null);
    setSuccessMessage(
      `Booked ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for ${bookedEvent.name}.`,
    );
  }

  function updateFilter<K extends keyof FilterState>(field: K, value: FilterState[K]) {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover live concerts, conferences, sports, and theatre shows.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-medium text-slate-600">
              Name
            </label>
            <input
              id="filter-name"
              type="text"
              value={filters.name}
              onChange={(e) => updateFilter('name', e.target.value)}
              placeholder="Search event name"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              value={filters.venue}
              onChange={(e) => updateFilter('venue', e.target.value)}
              placeholder="Search venue"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600">
              Category
            </label>
            <input
              id="filter-category"
              type="text"
              list="category-suggestions"
              value={filters.category}
              onChange={(e) => updateFilter('category', e.target.value)}
              placeholder="concert, conference..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <datalist id="category-suggestions">
              {SUGGESTED_CATEGORIES.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="block text-xs font-medium text-slate-600">
                Min Price
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.minPrice}
                onChange={(e) => updateFilter('minPrice', e.target.value)}
                placeholder="0"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="block text-xs font-medium text-slate-600">
                Max Price
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.maxPrice}
                onChange={(e) => updateFilter('maxPrice', e.target.value)}
                placeholder="500"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-date-from" className="block text-xs font-medium text-slate-600">
              Date From
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => updateFilter('dateFrom', e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-date-to" className="block text-xs font-medium text-slate-600">
              Date To
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) => updateFilter('dateTo', e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 lg:col-span-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Clear
            </button>
          </div>
        </div>
      </form>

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
          Loading upcoming events...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          No upcoming events match your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((item) => {
            const hasStarted = new Date(item.starts_at).getTime() <= nowMs;
            const isSoldOut = item.seats_available === 0;
            const isBookDisabled = isSoldOut || hasStarted;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                      {item.category}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{item.event_code}</span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900">{item.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">{item.venue}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(item.starts_at).toLocaleString()}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-lg font-bold text-slate-900">
                      ${Number(item.ticket_price).toFixed(2)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        isSoldOut ? 'text-red-600' : 'text-slate-500'
                      }`}
                    >
                      {isSoldOut
                        ? 'Sold Out'
                        : hasStarted
                          ? 'Event Started'
                          : `${item.seats_available} seats left`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBookDisabled}
                    onClick={() => setSelectedEvent(item)}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    Book
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BookModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </div>
  );
}
