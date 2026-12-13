"use client";

import { CATEGORIES, getCategory, parseDateKey, type CategoryId, type Expense } from "@/lib/budget";

type Props = {
  expenses: Expense[];
  hasAnyThisMonth: boolean;
  format: (n: number) => string;
  filter: CategoryId | "all";
  onFilterChange: (f: CategoryId | "all") => void;
  query: string;
  onQueryChange: (q: string) => void;
  onDelete: (expense: Expense) => void;
};

const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });

export default function ExpenseList({
  expenses,
  hasAnyThisMonth,
  format,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  onDelete,
}: Props) {
  // Group by day (expenses arrive sorted newest first).
  const groups: { date: string; items: Expense[]; total: number }[] = [];
  for (const e of expenses) {
    const last = groups[groups.length - 1];
    if (last && last.date === e.date) {
      last.items.push(e);
      last.total += e.amount;
    } else {
      groups.push({ date: e.date, items: [e], total: e.amount });
    }
  }

  const controlClass =
    "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          placeholder="Search expenses…"
          aria-label="Search expenses"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className={`${controlClass} flex-1`}
        />
        <select
          aria-label="Filter by category"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value as CategoryId | "all")}
          className={controlClass}
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 py-12 text-center">
          <p className="text-sm font-medium text-zinc-700">
            {hasAnyThisMonth ? "No expenses match your filters." : "No expenses this month."}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            {hasAnyThisMonth ? "Try another search or category." : "Add your first one with the form."}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.date}>
              <header className="mb-1.5 flex items-baseline justify-between px-1 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <span>{dayFormatter.format(parseDateKey(g.date))}</span>
                <span className="tabular-nums">{format(g.total)}</span>
              </header>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
                {g.items.map((e) => {
                  const cat = getCategory(e.category);
                  return (
                    <li key={e.id} className="group flex items-center gap-3 px-3 py-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden
                      >
                        {cat.name.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-900">{e.description}</p>
                        <p className="text-xs text-zinc-500">{cat.name}</p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-900">
                        {format(e.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDelete(e)}
                        aria-label={`Delete ${e.description}`}
                        className="shrink-0 rounded-md p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
