"use client";

import { useMemo } from "react";
import { byNewest, formatMoney, formatShortDate, getIncomeSource, totalsBySource, type Income } from "@budget/core";
import { ColorDot } from "@/components/ui/feedback";
import { DeleteButton } from "@/components/ui/DeleteButton";

export default function IncomeList({ incomes, onDelete }: { incomes: Income[]; onDelete: (income: Income) => void }) {
  const sorted = useMemo(() => [...incomes].sort(byNewest), [incomes]);
  const bySource = useMemo(() => totalsBySource(incomes), [incomes]);

  if (incomes.length === 0) {
    return <p className="py-6 text-center text-sm text-zinc-500">No income added for this month.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {bySource.map(({ source, total }) => (
          <span key={source.id} className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700">
            <ColorDot color={source.color} className="h-2 w-2" />
            {source.name} <span className="font-semibold tabular-nums">{formatMoney(total)}</span>
          </span>
        ))}
      </div>

      <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
        {sorted.map((i) => {
          const s = getIncomeSource(i.source);
          return (
            <li key={i.id} className="group flex items-center gap-2 px-2.5 py-2.5 sm:gap-3 sm:px-3">
              <ColorDot color={s.color} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-zinc-900 sm:truncate">
                  {i.description}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  {s.name} · {formatShortDate(i.date)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-700">+{formatMoney(i.amount)}</span>
              <DeleteButton label={i.description} onClick={() => onDelete(i)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
