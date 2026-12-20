"use client";

import { formatDayHeading, formatMoney, getCategory, type CategoryFilter, type DayGroup, type Expense } from "@budget/core";
import { categoryFilterOptions } from "@/lib/options";
import { cn } from "@/lib/cn";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { SelectField, controlClass } from "@/components/ui/Field";
import { EmptyState, Spinner } from "@/components/ui/feedback";
import { CameraIcon } from "@/components/ui/icons";

type Props = {
  groups: DayGroup[];
  hasAnyThisMonth: boolean;
  filter: CategoryFilter;
  onFilterChange: (f: CategoryFilter) => void;
  query: string;
  onQueryChange: (q: string) => void;
  onDelete: (expense: Expense) => void;
  /** Number of pictures/videos per expense id. */
  mediaCounts: Record<string, number>;
  /** Expense ids with files still uploading. */
  uploadingIds: Set<string>;
  onOpenMedia: (expense: Expense) => void;
};

export default function ExpenseList(props: Props) {
  const { groups, hasAnyThisMonth, filter, onFilterChange, query, onQueryChange } = props;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          placeholder="Search expenses…"
          aria-label="Search expenses"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className={cn(controlClass, "flex-1")}
        />
        <SelectField
          aria-label="Filter by category"
          value={filter}
          options={categoryFilterOptions}
          onValueChange={onFilterChange}
          className="sm:w-auto"
        />
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title={hasAnyThisMonth ? "No expenses match your filters." : "No expenses this month."}
          hint={hasAnyThisMonth ? "Try another search or category." : "Add your first one with the form."}
        />
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.date}>
              <header className="mb-1.5 flex items-baseline justify-between px-1 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <span>{formatDayHeading(g.date)}</span>
                <span className="tabular-nums">{formatMoney(g.total)}</span>
              </header>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
                {g.items.map((e) => (
                  <ExpenseRow key={e.id} expense={e} {...props} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function ExpenseRow({
  expense: e,
  mediaCounts,
  uploadingIds,
  onOpenMedia,
  onDelete,
}: Pick<Props, "mediaCounts" | "uploadingIds" | "onOpenMedia" | "onDelete"> & { expense: Expense }) {
  const cat = getCategory(e.category);
  return (
    <li className="group flex items-center gap-2 px-2.5 py-2.5 sm:gap-3 sm:px-3">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
        style={{ backgroundColor: cat.color }}
        aria-hidden
      >
        {cat.name.charAt(0)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-zinc-900 sm:truncate">{e.description}</p>
        <p className="truncate text-xs text-zinc-500">{cat.name}</p>
      </div>
      <MediaButton
        count={mediaCounts[e.id] ?? 0}
        uploading={uploadingIds.has(e.id)}
        label={e.description}
        onClick={() => onOpenMedia(e)}
      />
      <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-900">{formatMoney(e.amount)}</span>
      <DeleteButton label={e.description} onClick={() => onDelete(e)} />
    </li>
  );
}

function MediaButton({ count, uploading, label, onClick }: { count: number; uploading: boolean; label: string; onClick: () => void }) {
  const has = count > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={has ? `${count} pictures or videos for ${label}` : `Add pictures or videos to ${label}`}
      title={has ? `${count} picture${count === 1 ? "" : "s"} / video${count === 1 ? "" : "s"}` : "Add pictures or videos"}
      className={cn(
        "flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs transition",
        has || uploading
          ? "bg-emerald-50 font-medium text-emerald-800 hover:bg-emerald-100"
          : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
      )}
    >
      {uploading ? <Spinner className="h-4 w-4" /> : <CameraIcon />}
      {has && <span className="tabular-nums">{count}</span>}
    </button>
  );
}
