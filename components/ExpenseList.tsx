"use client";

import { CATEGORIES, getCategory, parseDateKey, type CategoryId, type Expense } from "@/lib/budget";
import { Spinner } from "./MediaGallery";

type Props = {
  expenses: Expense[];
  hasAnyThisMonth: boolean;
  format: (n: number) => string;
  filter: CategoryId | "all";
  onFilterChange: (f: CategoryId | "all") => void;
  query: string;
  onQueryChange: (q: string) => void;
  onDelete: (expense: Expense) => void;
  /** Number of pictures/videos per expense id. */
  mediaCounts: Record<string, number>;
  /** Expense ids with files still uploading. */
  uploadingIds: Set<string>;
  onOpenMedia: (expense: Expense) => void;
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
  mediaCounts,
  uploadingIds,
  onOpenMedia,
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
    "min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none sm:text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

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
                    <li key={e.id} className="group flex items-center gap-2 px-2.5 py-2.5 sm:gap-3 sm:px-3">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden
                      >
                        {cat.name.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-zinc-900 sm:truncate">
                          {e.description}
                        </p>
                        <p className="truncate text-xs text-zinc-500">{cat.name}</p>
                      </div>
                      <MediaButton
                        count={mediaCounts[e.id] ?? 0}
                        uploading={uploadingIds.has(e.id)}
                        label={e.description}
                        onClick={() => onOpenMedia(e)}
                      />
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-900">
                        {format(e.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDelete(e)}
                        aria-label={`Delete ${e.description}`}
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function MediaButton({
  count,
  uploading,
  label,
  onClick,
}: {
  count: number;
  uploading: boolean;
  label: string;
  onClick: () => void;
}) {
  const has = count > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={has ? `${count} pictures or videos for ${label}` : `Add pictures or videos to ${label}`}
      title={has ? `${count} picture${count === 1 ? "" : "s"} / video${count === 1 ? "" : "s"}` : "Add pictures or videos"}
      className={`flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs transition ${
        has || uploading
          ? "bg-emerald-50 font-medium text-emerald-800 hover:bg-emerald-100"
          : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
      }`}
    >
      {uploading ? (
        <Spinner className="h-4 w-4" />
      ) : (
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
          <path
            fillRule="evenodd"
            d="M1 8a2 2 0 0 1 2-2h.93a2 2 0 0 0 1.664-.89l.812-1.22A2 2 0 0 1 8.07 3h3.86a2 2 0 0 1 1.664.89l.812 1.22A2 2 0 0 0 16.07 6H17a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8Zm13.5 3a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM10 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
            clipRule="evenodd"
          />
        </svg>
      )}
      {has && <span className="tabular-nums">{count}</span>}
    </button>
  );
}
