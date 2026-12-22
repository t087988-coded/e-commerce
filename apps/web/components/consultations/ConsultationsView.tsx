"use client";

import { useEffect, useRef } from "react";
import { useConsultations, type Booking } from "@budget/core";
import { Card, Panel } from "@/components/ui/Card";
import { Banner, Spinner } from "@/components/ui/feedback";
import BookingForm from "./BookingForm";
import BookingList from "./BookingList";

/** Booking paid money-coaching sessions. Payment happens on Tap's hosted page. */
export default function ConsultationsView({ currentUserId, isAdmin }: { currentUserId: string | null; isAdmin: boolean }) {
  const c = useConsultations();
  const checkedReturn = useRef(false);

  // Back from Tap (/?view=consultations&booking=…): ask the server to check with Tap
  // straight away instead of waiting for the webhook, then tidy the address bar.
  useEffect(() => {
    if (checkedReturn.current) return;
    checkedReturn.current = true;
    const url = new URL(window.location.href);
    const id = url.searchParams.get("booking");
    if (!id) return;
    url.searchParams.delete("booking");
    window.history.replaceState(null, "", url.pathname + url.search);
    void c.checkPayment(id);
  }, [c]);

  async function goToCheckout(bookingId: string) {
    const url = await c.pay(bookingId);
    if (url) window.location.assign(url);
  }

  async function handleDelete(b: Booking) {
    if (window.confirm("Delete this booking?")) await c.remove(b.id);
  }

  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <Card>
        <h2 className="text-lg font-semibold text-zinc-900">Talk to a money coach</h2>
        <p className="mb-5 mt-1 text-sm text-zinc-500">
          One-to-one video sessions on budgeting, saving and paying off debt. Pick a time and pay securely with KNET or card.
        </p>
        <BookingForm services={c.services} paying={c.busyId !== null} onBooked={(b) => goToCheckout(b.id)} />
      </Card>

      <Panel title={isAdmin ? "All bookings" : "My bookings"}>
        {c.error && (
          <Banner
            tone="error"
            className="mb-4"
            action={
              <button type="button" onClick={c.dismissError} className="font-medium hover:underline">
                Dismiss
              </button>
            }
          >
            {c.error}
          </Banner>
        )}
        {c.bookings === null ? (
          <Spinner className="mx-auto h-6 w-6 text-zinc-400" />
        ) : (
          <BookingList
            bookings={c.bookings}
            serviceById={c.serviceById}
            now={c.now}
            busyId={c.busyId}
            currentUserId={currentUserId}
            onPay={(b) => void goToCheckout(b.id)}
            onCheck={(b) => void c.checkPayment(b.id)}
            onDelete={(b) => void handleDelete(b)}
          />
        )}
      </Panel>
    </div>
  );
}
