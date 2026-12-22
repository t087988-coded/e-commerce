"use client";

import {
  BOOKING_STATES,
  bookingState,
  canDeleteBooking,
  formatBookingTime,
  formatMoney,
  type Booking,
  type ConsultationService,
} from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, Spinner } from "@/components/ui/feedback";

type Props = {
  bookings: Booking[];
  serviceById: Map<string, ConsultationService>;
  now: number;
  busyId: string | null;
  currentUserId: string | null;
  onPay: (b: Booking) => void;
  onCheck: (b: Booking) => void;
  onDelete: (b: Booking) => void;
};

export default function BookingList({ bookings, serviceById, now, busyId, currentUserId, onPay, onCheck, onDelete }: Props) {
  if (bookings.length === 0) {
    return <EmptyState title="No bookings yet" hint="Book a consultation and it will show up here." />;
  }

  return (
    <ul className="divide-y divide-zinc-100">
      {bookings.map((b) => {
        const state = bookingState(b, now);
        const info = BOOKING_STATES[state];
        const mine = b.userId === currentUserId;
        const working = busyId === b.id;
        return (
          <li key={b.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-medium text-zinc-900">
                {serviceById.get(b.serviceId)?.name ?? b.serviceId}
                <Badge tone={info.tone}>{info.label}</Badge>
                {!mine && <Badge tone="violet">Customer booking</Badge>}
              </p>
              <p className="mt-0.5 text-sm text-zinc-600">{formatBookingTime(b)}</p>
              <p className="text-xs text-zinc-500">
                {formatMoney(b.amount)}
                {state === "failed" && b.failureReason ? ` · ${b.failureReason}` : ""}
                {b.notes ? ` · “${b.notes}”` : ""}
              </p>
            </div>
            {mine && (
              <div className="flex shrink-0 items-center gap-3">
                {working && <Spinner className="h-4 w-4 text-zinc-400" />}
                {state === "pending" && (
                  <Button variant="link" disabled={working} onClick={() => onCheck(b)}>
                    Check status
                  </Button>
                )}
                {info.canPay && (
                  <Button variant="primary" size="sm" disabled={working} onClick={() => onPay(b)}>
                    {state === "pending" ? "Continue payment" : state === "unpaid" ? "Pay now" : "Try again"}
                  </Button>
                )}
                {canDeleteBooking(b) && (
                  <Button variant="danger-link" disabled={working} onClick={() => onDelete(b)}>
                    Delete
                  </Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
