"use client";

import type { Category, CategoryId } from "@/lib/budget";

export type CategoryTotal = { category: Category; total: number; count: number };

type Props = {
  totals: CategoryTotal[];
  grandTotal: number;
  format: (n: number) => string;
  activeFilter: CategoryId | "all";
  onSelect: (id: CategoryId | "all") => void;
};

export default function CategoryBreakdown({ totals, grandTotal, format, activeFilter, onSelect }: Props) {
  if (totals.length === 0) {
    return <p className="py-6 text-center text-sm text-zinc-500">No spending this month yet.</p>;
  }

  return (
    <div className="space-y-4">
      {/* Stacked bar: the whole month at a glance */}
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100" aria-hidden>
        {totals.map(({ category, total }) => (
          <div
            key={category.id}
            style={{ width: `${(total / grandTotal) * 100}%`, backgroundColor: category.color }}
            title={category.name}
          />
        ))}
      </div>

      <ul className="space-y-1">
        {totals.map(({ category, total, count }) => {
          const pct = (total / grandTotal) * 100;
          const active = activeFilter === category.id;
          return (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => onSelect(active ? "all" : category.id)}
                aria-pressed={active}
                className={`w-full rounded-lg px-2 py-2 text-left transition hover:bg-zinc-50 ${
                  active ? "bg-zinc-100 ring-1 ring-zinc-300" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <span className="truncate font-medium text-zinc-800">{category.name}</span>
                    <span className="hidden whitespace-nowrap text-xs text-zinc-400 sm:inline">
                      {count} {count === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-zinc-900">
                    {format(total)}
                    <span className="ml-2 inline-block w-10 text-right text-xs text-zinc-500">
                      {pct.toFixed(0)}%
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: category.color }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
