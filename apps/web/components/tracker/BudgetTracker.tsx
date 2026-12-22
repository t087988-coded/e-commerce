"use client";

import "@/lib/backend";
import { useState, useSyncExternalStore } from "react";
import {
  clearAllData,
  dismissError,
  loadSampleData,
  useAppState,
  useExpenseFilters,
  useMonthData,
  useMonthNavigation,
  useUndoableDelete,
  type Expense,
} from "@budget/core";
import AuthForm from "@/components/auth/AuthForm";
import AdminPanel from "@/components/admin/AdminPanel";
import ConsultationsView from "@/components/consultations/ConsultationsView";
import CategoryBreakdown from "@/components/expenses/CategoryBreakdown";
import ExpenseForm from "@/components/expenses/ExpenseForm";
import ExpenseList from "@/components/expenses/ExpenseList";
import MediaGallery from "@/components/expenses/MediaGallery";
import IncomeForm from "@/components/income/IncomeForm";
import IncomeList from "@/components/income/IncomeList";
import { Button } from "@/components/ui/Button";
import { Card, Panel } from "@/components/ui/Card";
import { Banner, SegmentedControl, Toast } from "@/components/ui/feedback";
import MonthNav from "./MonthNav";
import SummaryCards from "./SummaryCards";
import TrackerHeader from "./TrackerHeader";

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
  return useIsClient() ? <Gate /> : <LoadingShell />;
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
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-zinc-200/70" />
        ))}
      </div>
    </main>
  );
}

type View = "tracker" | "admin" | "consultations";

const ADD_KINDS = [
  { value: "expense", label: "Add expense" },
  { value: "income", label: "Add income" },
] as const;

function Tracker() {
  const app = useAppState();
  const nav = useMonthNavigation();
  const filters = useExpenseFilters();
  const { summary, dayGroups, mediaCounts, uploadingIds } = useMonthData(nav.month, filters.filter, filters.query);
  const undo = useUndoableDelete();
  // "/?view=consultations" opens the bookings (Tap sends people back there after paying).
  const [view, setView] = useState<View>(() =>
    new URLSearchParams(window.location.search).get("view") === "consultations" ? "consultations" : "tracker",
  );
  const [addKind, setAddKind] = useState<"expense" | "income">("expense");
  const [mediaFor, setMediaFor] = useState<Expense | null>(null);

  const showAdmin = app.role === "admin" && view === "admin";
  const showConsultations = view === "consultations";
  const hasData = app.expenses.length > 0 || app.incomes.length > 0;

  function handleLoadSample() {
    const ok =
      !hasData ||
      window.confirm(
        "Replace your expenses, income, pictures, videos and budget with sample data for the last 3 months? This cannot be undone.",
      );
    if (!ok) return;
    void loadSampleData();
    undo.clear();
    nav.goToCurrent();
  }

  function handleReset() {
    if (!window.confirm("Delete all your expenses, income, pictures, videos and your budget from your account? This cannot be undone.")) return;
    void clearAllData();
    undo.clear();
    filters.reset();
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <TrackerHeader
        email={app.email}
        role={app.role}
        view={showAdmin ? "admin" : view}
        onViewChange={setView}
      />

      {app.error && (
        <Banner
          tone="error"
          className="mt-6"
          action={
            <button type="button" onClick={dismissError} className="font-medium hover:underline">
              Dismiss
            </button>
          }
        >
          {app.error}
        </Banner>
      )}

      {showAdmin ? (
        <AdminPanel currentUserId={app.userId} />
      ) : showConsultations ? (
        <ConsultationsView currentUserId={app.userId} isAdmin={app.role === "admin"} />
      ) : (
        <>
          {app.expenses.length === 0 && (
            <Banner
              tone="success"
              className="mt-6"
              action={
                <Button variant="primary" size="md" onClick={handleLoadSample} disabled={app.data === "loading"}>
                  {app.data === "loading" ? "Loading…" : "Load sample data"}
                </Button>
              }
            >
              No expenses yet. Add your first one below, or explore with sample data for the last 3 months.
            </Banner>
          )}

          <MonthNav nav={nav} />
          <SummaryCards summary={summary} budget={app.monthlyBudget} />

          {/* One column on phones and tablets; form + breakdown beside the list on desktops */}
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-6">
              <Card>
                <SegmentedControl label="What to add" value={addKind} options={ADD_KINDS} onChange={setAddKind} className="mb-4" />
                {addKind === "expense" ? <ExpenseForm onAdded={nav.showDate} /> : <IncomeForm onAdded={nav.showDate} />}
              </Card>
              <Panel title="Where it went">
                <CategoryBreakdown
                  totals={summary.categoryTotals}
                  grandTotal={summary.spent}
                  activeFilter={filters.filter}
                  onToggle={filters.toggleCategory}
                />
              </Panel>
              <Panel title="Income">
                <IncomeList incomes={summary.incomes} onDelete={(i) => void undo.removeIncome(i)} />
              </Panel>
            </div>

            <Panel title="Expenses">
              <ExpenseList
                groups={dayGroups}
                hasAnyThisMonth={summary.expenses.length > 0}
                filter={filters.filter}
                onFilterChange={filters.setFilter}
                query={filters.query}
                onQueryChange={filters.setQuery}
                onDelete={(e) => void undo.removeExpense(e)}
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
              {hasData && (
                <button type="button" onClick={handleReset} className="text-red-500 hover:underline">
                  Reset all data
                </button>
              )}
            </div>
          </footer>
        </>
      )}

      {mediaFor && <MediaGallery expense={mediaFor} onClose={() => setMediaFor(null)} />}
      {undo.label && <Toast message={undo.label} actionLabel="Undo" onAction={undo.undo} />}
    </main>
  );
}
