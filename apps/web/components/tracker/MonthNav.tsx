"use client";

import { formatMonth, formatMonthName, type useMonthNavigation } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/feedback";

export default function MonthNav({ nav }: { nav: ReturnType<typeof useMonthNavigation> }) {
  return (
    <nav className="mt-6 flex flex-wrap items-center gap-2" aria-label="Month">
      <Button onClick={nav.previous} aria-label="Previous month">
        ←
      </Button>
      <h2 className="min-w-36 text-center text-lg font-semibold text-zinc-900 sm:min-w-44">{formatMonth(nav.month)}</h2>
      <Button onClick={nav.next} disabled={!nav.canGoNext} aria-label="Next month">
        →
      </Button>
      {nav.isCurrentMonth ? (
        <span className="ml-1">
          <Badge tone="emerald">This month</Badge>
        </span>
      ) : (
        <Button variant="accent" size="sm" onClick={nav.goToCurrent} className="ml-1">
          ← Back to {formatMonthName(nav.currentMonth)}
        </Button>
      )}
    </nav>
  );
}
