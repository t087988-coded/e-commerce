"use client";

import { getIncomeSource, parseDateKey, type Income } from "@/lib/budget";

const dayFormatter = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

type Props = {
  incomes: Income[];
  format: (n: number) => string;
  onDelete: (income: Income) => void;
};

export default function IncomeList({ incomes, format, onDelete }: Props) {
  if (incomes.length === 0) {
    return <p className="py-6 text-center text-sm text-zinc-500">No income added for this month.</p>;
  }

  const sorted = [...incomes].sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1,
  );

  const bySource = new Map<string, number>();
  for (const i of incomes) bySource.set(i.source, (bySource.get(i.source) ?? 0) + i.amount);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[...bySource.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([id, total]) => {
            const s = getIncomeSource(id);
            return (
              <span
                key={id}
                className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name} <span className="font-semibold tabular-nums">{format(total)}</span>
              </span>
            );
          })}
      </div>

      <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
        {sorted.map((i) => {
          const s = getIncomeSource(i.source);
          return (
            <li key={i.id} className="group flex items-center gap-2 px-2.5 py-2.5 sm:gap-3 sm:px-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-zinc-900 sm:truncate">
                  {i.description}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  {s.name} · {dayFormatter.format(parseDateKey(i.date))}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-700">+{format(i.amount)}</span>
              <button
                type="button"
                onClick={() => onDelete(i)}
                aria-label={`Delete ${i.description}`}
                className="-mr-1 shrink-0 rounded-md p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
                  <path
                    fillRule="evenodd"
                    d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
