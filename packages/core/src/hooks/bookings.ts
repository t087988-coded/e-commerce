import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bookingsApi } from "../api/bookings";
import { errorMessage } from "../api/client";
import {
  MAX_NOTES_LENGTH,
  bookableDays,
  bookingState,
  kuwaitTime,
  slotsForDay,
  sortBookings,
  CLOSE_HOUR,
  OPEN_HOUR,
  type Booking,
  type BusyRange,
  type ConsultationService,
} from "../domain/bookings";

const POLL_MS = 4000;

/** A clock that ticks every `ms`, so "expired" and "past" update on their own. */
function useNow(ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * The consultations screen: services, the user's bookings (all bookings for an
 * admin), paying, and watching a payment until the server confirms it.
 *
 * The app never decides a booking is paid. It only shows what the database says,
 * and the database is only changed by the edge functions after Tap confirms.
 */
export function useConsultations() {
  const now = useNow();
  const [services, setServices] = useState<ConsultationService[]>([]);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The booking a pay/check/delete is running for; buttons are disabled meanwhile. */
  const [busyId, setBusyId] = useState<string | null>(null);
  const inFlight = useRef(false);

  const reload = useCallback(async () => {
    try {
      setBookings(await bookingsApi.list());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.all([bookingsApi.services(), bookingsApi.list()])
      .then(([s, b]) => {
        if (!alive) return;
        setServices(s);
        setBookings(b);
      })
      .catch((err) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
    };
  }, []);

  // While a checkout is open somewhere, keep reading the row until the webhook lands.
  const watching = useMemo(
    () => (bookings ?? []).some((b) => bookingState(b, now) === "pending"),
    [bookings, now],
  );
  useEffect(() => {
    if (!watching) return;
    const id = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(id);
  }, [watching, reload]);

  /** Runs one action at a time; a second tap while it runs is ignored. */
  const guarded = useCallback(
    async <T,>(id: string, run: () => Promise<T>): Promise<T | null> => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setBusyId(id);
      setError(null);
      try {
        return await run();
      } catch (err) {
        setError(errorMessage(err));
        return null;
      } finally {
        inFlight.current = false;
        setBusyId(null);
        void reload();
      }
    },
    [reload],
  );

  /** Resolves with Tap's checkout URL to open, or null if it's already paid / failed. */
  const pay = useCallback(
    (bookingId: string) => guarded(bookingId, async () => (await bookingsApi.pay(bookingId)).url ?? null),
    [guarded],
  );

  /** Ask the server to check with Tap now, e.g. right after returning from checkout. */
  const checkPayment = useCallback(
    (bookingId: string) => guarded(bookingId, () => bookingsApi.refresh(bookingId)),
    [guarded],
  );

  const remove = useCallback(
    (bookingId: string) =>
      guarded(bookingId, async () => {
        await bookingsApi.remove(bookingId);
        setBookings((prev) => prev?.filter((b) => b.id !== bookingId) ?? null);
      }),
    [guarded],
  );

  const sorted = useMemo(() => (bookings ? sortBookings(bookings, now) : null), [bookings, now]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  return {
    now,
    services,
    serviceById,
    bookings: sorted,
    error,
    dismissError: () => setError(null),
    busyId,
    reload,
    pay,
    checkPayment,
    remove,
  };
}

/** The "book a consultation" form: service, day, time slot and notes. */
export function useBookingForm(services: ConsultationService[]) {
  const now = useNow(60_000);
  const days = useMemo(() => bookableDays(now), [now]);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const service = services.find((s) => s.id === serviceId) ?? services[0] ?? null;
  const day = dayKey ?? days[0]?.key ?? null;

  const [busyVersion, setBusyVersion] = useState(0);
  useEffect(() => {
    if (!day) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingSlots(true);
    void bookingsApi
      .busy(kuwaitTime(day, OPEN_HOUR), kuwaitTime(day, CLOSE_HOUR))
      .then((b) => alive && setBusy(b))
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoadingSlots(false));
    return () => {
      alive = false;
    };
  }, [day, busyVersion]);

  const slots = useMemo(
    () => (day && service ? slotsForDay(day, service.durationMinutes, busy, now) : []),
    [day, service, busy, now],
  );
  const chosen = slots.find((s) => s.startsAt === startsAt && s.available) ? startsAt : null;

  function chooseService(id: string) {
    setServiceId(id);
    setStartsAt(null);
  }
  function chooseDay(key: string) {
    setDayKey(key);
    setStartsAt(null);
  }

  /** Creates the booking (which holds the slot for 15 minutes). Resolves with it, or null. */
  async function submit(): Promise<Booking | null> {
    if (submitting) return null;
    if (!service) return setError("Pick a consultation."), null;
    if (chosen == null) return setError("Pick a time."), null;
    if (notes.length > MAX_NOTES_LENGTH) return setError(`Keep notes under ${MAX_NOTES_LENGTH} characters.`), null;
    setSubmitting(true);
    setError(null);
    try {
      return await bookingsApi.create({ serviceId: service.id, startsAt: chosen, notes: notes.trim() });
    } catch (err) {
      setError(errorMessage(err));
      setBusyVersion((v) => v + 1); // someone may have taken it: refresh the grid
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setStartsAt(null);
    setNotes("");
    setError(null);
  }

  return {
    service,
    chooseService,
    days,
    day,
    chooseDay,
    slots,
    loadingSlots,
    startsAt: chosen,
    setStartsAt,
    notes,
    setNotes,
    error,
    submitting,
    submit,
    reset,
  };
}
