"use client";

import { budgetStatus, formatMoney, formatMonthName, plural, useBudgetEditor, type MonthSummary } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/feedback";

/** The four headline cards: income, spent, left over, budget. 2 columns on phones, 4 on desktops. */
export default function SummaryCards({ summary, budget }: { summary: MonthSummary; budget: number | null }) {
  const name = formatMonthName(summary.month);
  const s = summary;

  return (
    <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatCard label={s.isCurrentMonth ? "Income this month" : `Income in ${name}`} value={formatMoney(s.income)}>
        <span className="text-zinc-500">
          {s.incomes.length === 0 ? "Nothing added yet" : plural(s.incomes.length, "payment")}
        </span>
      </StatCard>

      <StatCard label={s.isCurrentMonth ? "Spent this month" : `Spent in ${name}`} value={formatMoney(s.spent)}>
        <span className="block truncate">
          {s.changePct === null ? (
            <span className="text-zinc-400">No data for {formatMonthName(s.previousMonth)}</span>
          ) : (
            <span className={s.changePct > 0 ? "text-red-600" : "text-emerald-600"}>
              {s.changePct > 0 ? "▲" : "▼"} {Math.abs(s.changePct).toFixed(0)}% vs {formatMonthName(s.previousMonth)}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-zinc-500">{formatMoney(s.dailyAverage)} a day</span>
      </StatCard>

      <StatCard
        label={s.leftOver < 0 ? "Overspent" : "Left over"}
        value={formatMoney(Math.abs(s.leftOver))}
        tone={s.leftOver < 0 ? "bad" : s.income > 0 ? "good" : "neutral"}
      >
        <span className="text-zinc-500">
          {s.savedPct === null
            ? "Add income to see this"
            : s.leftOver < 0
              ? "Spent more than came in"
              : `${s.savedPct.toFixed(0)}% of income saved`}
        </span>
      </StatCard>

      <BudgetCard budget={budget} spent={s.spent} />
    </section>
  );
}

function BudgetCard({ budget, spent }: { budget: number | null; spent: number }) {
  const editor = useBudgetEditor(budget);

  if (editor.editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          editor.save();
        }}
        className="min-w-0 rounded-2xl border border-emerald-300 bg-white p-4 shadow-sm sm:p-5"
      >
        <label htmlFor="budget" className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Monthly budget
        </label>
        <input
          id="budget"
          type="number"
          min="0"
          step="any"
          autoFocus
          value={editor.draft}
          onChange={(e) => editor.setDraft(e.target.value)}
          placeholder="e.g. 750"
          className="mt-2 w-full min-w-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-lg tabular-nums text-zinc-900 outline-none focus:border-emerald-500"
        />
        <div className="mt-2 flex gap-3 text-xs">
          <Button type="submit" variant="link" className="font-semibold">
            Save
          </Button>
          <button type="button" onClick={editor.cancel} className="text-zinc-500 hover:underline">
            Cancel
          </button>
          {budget !== null && (
            <button type="button" onClick={editor.remove} className="ml-auto text-red-500 hover:underline">
              Remove
            </button>
          )}
        </div>
      </form>
    );
  }

  if (budget === null) {
    return (
      <button
        type="button"
        onClick={editor.start}
        className="flex min-w-0 flex-col items-start rounded-2xl border border-dashed border-zinc-300 bg-white p-4 text-left transition hover:border-emerald-400 hover:bg-emerald-50/40 sm:p-5"
      >
        <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Monthly budget</span>
        <span className="mt-2 text-lg font-semibold text-emerald-700">+ Set a budget</span>
        <span className="mt-2 text-xs text-zinc-400">Track how much you have left</span>
      </button>
    );
  }

  const status = budgetStatus(budget, spent);
  return (
    <StatCard
      label={status.over ? "Over budget" : "Left to spend"}
      value={formatMoney(Math.abs(status.remaining))}
      tone={status.over ? "bad" : "neutral"}
      action={
        <button type="button" onClick={editor.start} className="text-xs text-zinc-400 hover:text-zinc-700">
          Edit
        </button>
      }
    >
      <ProgressBar pct={status.barPct} level={status.level} />
      <p className="mt-1.5 truncate text-zinc-500">
        {status.usedPct.toFixed(0)}% of {formatMoney(budget)}
      </p>
    </StatCard>
  );
}
