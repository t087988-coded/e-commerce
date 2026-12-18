"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  clearAllData,
  deleteExpense,
  deleteIncome,
  dismissError,
  getCategory,
  loadSampleData,
  formatMoney as format,
  parseDateKey,
  purgeFiles,
  restoreExpense,
  restoreIncome,
  setMonthlyBudget,
  shiftMonth,
  signOut,
  toMonthKey,
  useAppState,
  type Attachment,
  type CategoryId,
  type Expense,
  type Income,
} from "@/lib/budget";
import ExpenseForm from "./ExpenseForm";
import CategoryBreakdown, { type CategoryTotal } from "./CategoryBreakdown";
import ExpenseList from "./ExpenseList";
import IncomeForm from "./IncomeForm";
import IncomeList from "./IncomeList";
import AuthForm from "./AuthForm";
import MediaGallery from "./MediaGallery";
import AdminPanel, { RoleBadge } from "./AdminPanel";

const noopSubscribe = () => () => {};

/** True only in the browser, so dates and the auth session never mismatch the server HTML. */
function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export default function BudgetTracker() {
  const isClient = useIsClient();
  return isClient ? <Gate /> : <LoadingShell />;
}

/** Shows the sign-in screen, a loading skeleton, or the tracker, depending on auth state. */
function Gate() {
  const app = useAppState();
  if (app.auth === "loading") return <LoadingShell />;
  if (app.auth === "signedOut") return <AuthForm />;
  if (app.data !== "ready" && app.expenses.length === 0) return <LoadingShell />;
  return <Tracker />;
}

function LoadingShell() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="h-10 w-56 animate-pulse rounded-lg bg-zinc-200" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-zinc-200/70" />
        ))}
      </div>
    </main>
  );
}

const monthFormatter = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const shortMonthFormatter = new Intl.DateTimeFormat(undefined, { month: "long" });

function Tracker() {
  const data = useAppState();
  const currentMonth = toMonthKey(new Date());
  const [month, setMonth] = useState(currentMonth);
  const [filter, setFilter] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [deleted, setDeleted] = useState<{ expense: Expense; attachments: Attachment[] } | null>(null);
  const [mediaFor, setMediaFor] = useState<Expense | null>(null);
  const [view, setView] = useState<"tracker" | "admin">("tracker");
  const [addKind, setAddKind] = useState<"expense" | "income">("expense");
  const [deletedIncome, setDeletedIncome] = useState<Income | null>(null);
  const isAdmin = data.role === "admin";
  const showAdmin = isAdmin && view === "admin";

  const mediaCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of data.attachments) counts[a.expenseId] = (counts[a.expenseId] ?? 0) + 1;
    return counts;
  }, [data.attachments]);
  const uploadingIds = useMemo(() => new Set(data.uploads.map((u) => u.expenseId)), [data.uploads]);

  const monthExpenses = useMemo(
    () => data.expenses.filter((e) => e.date.startsWith(month)),
    [data.expenses, month],
  );
  const prevMonth = shiftMonth(month, -1);
  const prevTotal = useMemo(
    () => data.expenses.filter((e) => e.date.startsWith(prevMonth)).reduce((s, e) => s + e.amount, 0),
    [data.expenses, prevMonth],
  );

  const total = monthExpenses.reduce((s, e) => s + e.amount, 0);

  const monthIncomes = useMemo(() => data.incomes.filter((i) => i.date.startsWith(month)), [data.incomes, month]);
  const incomeTotal = monthIncomes.reduce((s, i) => s + i.amount, 0);
  const leftOver = incomeTotal - total;

  const categoryTotals: CategoryTotal[] = useMemo(() => {
    const map = new Map<string, CategoryTotal>();
    for (const e of monthExpenses) {
      const row = map.get(e.category) ?? { category: getCategory(e.category), total: 0, count: 0 };
      row.total += e.amount;
      row.count += 1;
      map.set(e.category, row);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [monthExpenses]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return monthExpenses
      .filter((e) => filter === "all" || e.category === filter)
      .filter((e) => !q || e.description.toLowerCase().includes(q))
      .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  }, [monthExpenses, filter, query]);

  // Daily average: days elapsed for the current month, full month for past ones.
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const daysCounted =
    month === currentMonth ? new Date().getDate() : month < currentMonth ? daysInMonth : 0;
  const dailyAvg = daysCounted > 0 ? total / daysCounted : 0;

  // Undo window for deletes. When it closes, the expense's files are removed for good.
  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(() => {
      if (deleted.attachments.length > 0) void purgeFiles(deleted.attachments.map((a) => a.path));
      setDeleted(null);
    }, 6000);
    return () => clearTimeout(t);
  }, [deleted]);

  useEffect(() => {
    if (!deletedIncome) return;
    const t = setTimeout(() => setDeletedIncome(null), 6000);
    return () => clearTimeout(t);
  }, [deletedIncome]);

  async function handleDeleteIncome(i: Income) {
    setDeleted(null);
    const removed = await deleteIncome(i.id);
    if (removed) setDeletedIncome(removed);
  }

  async function handleDelete(e: Expense) {
    // A new delete ends the previous undo window early.
    if (deleted && deleted.attachments.length > 0) void purgeFiles(deleted.attachments.map((a) => a.path));
    setDeleted(null);
    setDeletedIncome(null);
    const attachments = await deleteExpense(e.id);
    if (attachments) setDeleted({ expense: e, attachments });
  }

  function handleAdded(date: string) {
    const addedMonth = date.slice(0, 7);
    if (addedMonth !== month) setMonth(addedMonth);
  }

  function handleLoadSample() {
    if (
      (data.expenses.length === 0 && data.incomes.length === 0) ||
      window.confirm("Replace your expenses, income, pictures, videos and budget with sample data for the last 3 months? This cannot be undone.")
    ) {
      loadSampleData();
      setDeleted(null);
      setMonth(currentMonth);
    }
  }

  function handleReset() {
    if (window.confirm("Delete all your expenses, income, pictures, videos and your budget from your account? This cannot be undone.")) {
      clearAllData();
      setDeleted(null);
      setDeletedIncome(null);
      setFilter("all");
      setQuery("");
    }
  }

  const change = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Budget Tracker</h1>
          <p className="mt-1 text-sm text-zinc-500 sm:text-base">Where your money goes: what you spent, how much, on what.</p>
        </div>
        <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
          <div className="flex w-full flex-wrap items-center gap-2 text-sm sm:w-auto sm:justify-end sm:gap-3">
            <span className="min-w-0 max-w-full truncate text-zinc-600 sm:max-w-56" title={data.email ?? undefined}>
              {data.email}
            </span>
            {data.role && <RoleBadge role={data.role} />}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setView(showAdmin ? "tracker" : "admin")}
                className="whitespace-nowrap rounded-lg border border-violet-300 bg-violet-50 px-3 py-1 font-medium text-violet-800 hover:bg-violet-100"
              >
                {showAdmin ? "Back to my tracker" : "Admin panel"}
              </button>
            )}
            <button
              type="button"
              onClick={() => signOut()}
              className="ml-auto whitespace-nowrap rounded-lg border sm:ml-0 border-zinc-300 bg-white px-3 py-1 text-zinc-700 hover:bg-zinc-50"
            >
              Sign out
            </button>
          </div>
          <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600">
            Amounts in Kuwaiti dinar (KWD)
          </span>
        </div>
      </header>

      {data.error && (
        <div
          role="alert"
          className="mt-6 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{data.error}</span>
          <button type="button" onClick={dismissError} className="shrink-0 font-medium hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {showAdmin ? (
        <AdminPanel currentUserId={data.userId} />
      ) : (
        <>
          {data.expenses.length === 0 && (
            <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center">
              <span>No expenses yet. Add your first one below, or explore with sample data for the last 3 months.</span>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={data.data === "loading"}
                className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {data.data === "loading" ? "Loading…" : "Load sample data"}
              </button>
            </div>
          )}

          {/* Month navigation */}
          <nav className="mt-6 flex flex-wrap items-center gap-2" aria-label="Month">
            <button
              type="button"
              onClick={() => setMonth(shiftMonth(month, -1))}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50"
              aria-label="Previous month"
            >
              ←
            </button>
            <h2 className="min-w-36 text-center text-lg font-semibold text-zinc-900 sm:min-w-44">
              {monthFormatter.format(parseDateKey(month))}
            </h2>
            <button
              type="button"
              onClick={() => setMonth(shiftMonth(month, 1))}
              disabled={month >= currentMonth}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
              aria-label="Next month"
            >
              →
            </button>
            {month === currentMonth ? (
              <span className="ml-1 whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                This month
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setMonth(currentMonth)}
                className="ml-1 whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
              >
                ← Back to {shortMonthFormatter.format(parseDateKey(currentMonth))}
              </button>
            )}
          </nav>

          {/* Summary */}
          <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label={month === currentMonth ? "Income this month" : `Income in ${shortMonthFormatter.format(parseDateKey(month))}`} value={format(incomeTotal)}>
              <span className="text-zinc-500">
                {monthIncomes.length === 0
                  ? "Nothing added yet"
                  : `${monthIncomes.length} ${monthIncomes.length === 1 ? "payment" : "payments"}`}
              </span>
            </StatCard>
            <StatCard
              label={month === currentMonth ? "Spent this month" : `Spent in ${shortMonthFormatter.format(parseDateKey(month))}`}
              value={format(total)}
            >
              <span className="block truncate">
                {change === null ? (
                  <span className="text-zinc-400">No data for {shortMonthFormatter.format(parseDateKey(prevMonth))}</span>
                ) : (
                  <span className={change > 0 ? "text-red-600" : "text-emerald-600"}>
                    {change > 0 ? "▲" : "▼"} {Math.abs(change).toFixed(0)}% vs{" "}
                    {shortMonthFormatter.format(parseDateKey(prevMonth))}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block truncate text-zinc-500">{format(dailyAvg)} a day</span>
            </StatCard>
            <StatCard label={leftOver < 0 ? "Overspent" : "Left over"} value={format(Math.abs(leftOver))} tone={leftOver < 0 ? "bad" : incomeTotal > 0 ? "good" : undefined}>
              <span className="text-zinc-500">
                {incomeTotal > 0
                  ? leftOver < 0
                    ? "Spent more than came in"
                    : `${((leftOver / incomeTotal) * 100).toFixed(0)}% of income saved`
                  : "Add income to see this"}
              </span>
            </StatCard>
            <BudgetCard budget={data.monthlyBudget} spent={total} format={format} />
          </section>

          {/* Main */}
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-6">
              <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 grid grid-cols-2 rounded-lg bg-zinc-100 p-1 text-sm font-medium" role="tablist" aria-label="What to add">
                  {(["expense", "income"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={addKind === k}
                      onClick={() => setAddKind(k)}
                      className={`rounded-md py-1.5 transition ${
                        addKind === k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"
                      }`}
                    >
                      {k === "expense" ? "Add expense" : "Add income"}
                    </button>
                  ))}
                </div>
                {addKind === "expense" ? <ExpenseForm onAdded={handleAdded} /> : <IncomeForm onAdded={handleAdded} />}
              </section>
              <Panel title="Where it went">
                <CategoryBreakdown
                  totals={categoryTotals}
                  grandTotal={total}
                  format={format}
                  activeFilter={filter}
                  onSelect={setFilter}
                />
              </Panel>
              <Panel title="Income">
                <IncomeList incomes={monthIncomes} format={format} onDelete={handleDeleteIncome} />
              </Panel>
            </div>

            <Panel title="Expenses">
              <ExpenseList
                expenses={visible}
                hasAnyThisMonth={monthExpenses.length > 0}
                format={format}
                filter={filter}
                onFilterChange={setFilter}
                query={query}
                onQueryChange={setQuery}
                onDelete={handleDelete}
                mediaCounts={mediaCounts}
                uploadingIds={uploadingIds}
                onOpenMedia={setMediaFor}
              />
            </Panel>
          </div>

          <footer className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-zinc-200 pt-6 text-xs text-zinc-400 sm:flex-row">
            <p>Your expenses, income, pictures and videos are saved to your account in Supabase.</p>
            <div className="flex gap-4">
              <button type="button" onClick={handleLoadSample} className="text-zinc-500 hover:text-zinc-800 hover:underline">
                Load sample data
              </button>
              {(data.expenses.length > 0 || data.incomes.length > 0) && (
                <button type="button" onClick={handleReset} className="text-red-500 hover:underline">
                  Reset all data
                </button>
              )}
            </div>
          </footer>

        </>
      )}

      {mediaFor && <MediaGallery expense={mediaFor} onClose={() => setMediaFor(null)} />}

      {deletedIncome && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          <span className="max-w-60 truncate">Deleted income “{deletedIncome.description}”</span>
          <button
            type="button"
            onClick={() => {
              restoreIncome(deletedIncome);
              setDeletedIncome(null);
            }}
            className="font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Undo
          </button>
        </div>
      )}

      {/* Undo toast */}
      {deleted && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          <span className="max-w-60 truncate">Deleted “{deleted.expense.description}”</span>
          <button
            type="button"
            onClick={() => {
              restoreExpense(deleted.expense, deleted.attachments);
              setDeleted(null);
            }}
            className="font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Undo
          </button>
        </div>
      )}
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="mb-4 text-sm font-semibold text-zinc-900">{title}</h3>
      {children}
    </section>
  );
}

function StatCard({
  label,
  value,
  tone,
  children,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-zinc-500 sm:text-xs">{label}</p>
      <p
        className={`mt-2 truncate text-base font-bold tabular-nums tracking-tight sm:text-2xl sm:tracking-normal ${
          tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-600" : "text-zinc-900"
        }`}
      >
        {value}
      </p>
      <div className="mt-2 text-xs">{children}</div>
    </div>
  );
}

function BudgetCard({
  budget,
  spent,
  format,
}: {
  budget: number | null;
  spent: number;
  format: (n: number) => string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  function startEdit() {
    setDraft(budget ? String(budget) : "");
    setEditing(true);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const v = Number(draft);
    setMonthlyBudget(Number.isFinite(v) && v > 0 ? v : null);
    setEditing(false);
  }

  if (editing) {
    return (
      <form onSubmit={save} className="min-w-0 rounded-2xl border border-emerald-300 bg-white p-4 shadow-sm sm:p-5">
        <label htmlFor="budget" className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Monthly budget
        </label>
        <input
          id="budget"
          type="number"
          min="0"
          step="any"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="e.g. 750"
          className="mt-2 w-full min-w-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-lg tabular-nums text-zinc-900 outline-none focus:border-emerald-500"
        />
        <div className="mt-2 flex gap-3 text-xs">
          <button type="submit" className="font-semibold text-emerald-700 hover:underline">
            Save
          </button>
          <button type="button" onClick={() => setEditing(false)} className="text-zinc-500 hover:underline">
            Cancel
          </button>
          {budget !== null && (
            <button
              type="button"
              onClick={() => {
                setMonthlyBudget(null);
                setEditing(false);
              }}
              className="ml-auto text-red-500 hover:underline"
            >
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
        onClick={startEdit}
        className="flex min-w-0 flex-col items-start rounded-2xl border border-dashed border-zinc-300 bg-white p-4 text-left sm:p-5 transition hover:border-emerald-400 hover:bg-emerald-50/40"
      >
        <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Monthly budget</span>
        <span className="mt-2 text-lg font-semibold text-emerald-700">+ Set a budget</span>
        <span className="mt-2 text-xs text-zinc-400">Track how much you have left</span>
      </button>
    );
  }

  const remaining = budget - spent;
  const pct = Math.min((spent / budget) * 100, 100);
  const over = remaining < 0;
  const barColor = over ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500";

  return (
    <div className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-[11px] font-medium uppercase tracking-wide text-zinc-500 sm:text-xs">
          {over ? "Over budget" : "Left to spend"}
        </p>
        <button type="button" onClick={startEdit} className="text-xs text-zinc-400 hover:text-zinc-700">
          Edit
        </button>
      </div>
      <p className={`mt-2 truncate text-base font-bold tabular-nums tracking-tight sm:text-2xl sm:tracking-normal ${over ? "text-red-600" : "text-zinc-900"}`}>
        {format(Math.abs(remaining))}
      </p>
      <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-100">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 truncate text-xs text-zinc-500">
        {((spent / budget) * 100).toFixed(0)}% of {format(budget)}
      </p>
    </div>
  );
}
