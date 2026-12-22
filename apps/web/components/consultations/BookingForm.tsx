"use client";

import { MAX_NOTES_LENGTH, formatMoney, useBookingForm, type Booking, type ConsultationService } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { FormError, Label, SelectField, controlClass } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";

type Props = {
  services: ConsultationService[];
  /** Called with the new booking; the parent starts checkout. */
  onBooked: (booking: Booking) => Promise<void>;
  paying: boolean;
};

/** Pick a consultation, a day and a free time, then go to payment. */
export default function BookingForm({ services, onBooked, paying }: Props) {
  const form = useBookingForm(services);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const booking = await form.submit();
    if (booking) {
      form.reset();
      await onBooked(booking);
    }
  }

  if (services.length === 0) return <Spinner className="mx-auto h-6 w-6 text-zinc-400" />;

  const busy = form.submitting || paying;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <fieldset>
        <legend className="mb-2 text-xs font-medium text-zinc-600">Consultation</legend>
        <div className="grid gap-2">
          {services.map((s) => {
            const active = form.service?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => form.chooseService(s.id)}
                aria-pressed={active}
                className={cn(
                  "rounded-xl border p-3 text-left transition",
                  active ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20" : "border-zinc-200 hover:border-zinc-300",
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-zinc-900">{s.name}</span>
                  <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-zinc-900">{formatMoney(s.price)}</span>
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  {s.durationMinutes} min · {s.description}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <SelectField
        id="booking-day"
        label="Day"
        value={form.day ?? ""}
        options={form.days.map((d) => ({ value: d.key, label: d.label }))}
        onValueChange={form.chooseDay}
      />

      <div>
        <Label>Time (Kuwait)</Label>
        {form.loadingSlots ? (
          <Spinner className="h-5 w-5 text-zinc-400" />
        ) : form.slots.length === 0 ? (
          <p className="text-sm text-zinc-500">No times left on this day.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {form.slots.map((slot) => (
              <button
                key={slot.startsAt}
                type="button"
                disabled={!slot.available}
                onClick={() => form.setStartsAt(slot.startsAt)}
                aria-pressed={form.startsAt === slot.startsAt}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-sm tabular-nums transition",
                  form.startsAt === slot.startsAt
                    ? "border-emerald-600 bg-emerald-600 font-semibold text-white"
                    : "border-zinc-200 text-zinc-700 hover:border-zinc-400",
                  !slot.available && "cursor-not-allowed border-dashed text-zinc-300 line-through hover:border-zinc-200",
                )}
              >
                {slot.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <Label htmlFor="booking-notes">What would you like help with? (optional)</Label>
        <textarea
          id="booking-notes"
          rows={3}
          maxLength={MAX_NOTES_LENGTH}
          value={form.notes}
          onChange={(e) => form.setNotes(e.target.value)}
          placeholder="e.g. I want to start saving for a car"
          className={cn(controlClass, "resize-y")}
        />
      </div>

      <FormError>{form.error}</FormError>

      <Button type="submit" variant="primary" size="lg" disabled={busy}>
        {busy ? "Opening secure payment…" : form.service ? `Book and pay ${formatMoney(form.service.price)}` : "Book"}
      </Button>
      <p className="text-center text-xs text-zinc-500">
        You&apos;ll pay on Tap&apos;s secure page. The time is held for you for 15 minutes.
      </p>
    </form>
  );
}
