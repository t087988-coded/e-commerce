/* View-model hooks for the main tracker screen. UI-free: the web and mobile apps only render. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { shiftMonth, toMonthKey } from "../domain/dates";
import { UNDO_WINDOW_MS } from "../domain/constants";
import {
  countByExpense,
  filterExpenses,
  groupByDay,
  summarizeMonth,
  uploadingExpenseIds,
  type CategoryFilter,
} from "../domain/selectors";
import type { Attachment, Expense, Income } from "../domain/types";
import { deleteExpense, deleteIncome, purgeFiles, restoreExpense, restoreIncome } from "../store/actions";
import { useAppSelector } from "../store/state";

/** Which month is on screen, and moving between months (never past the current one). */
export function useMonthNavigation() {
  const currentMonth = toMonthKey(new Date());
  const [month, setMonth] = useState(currentMonth);
  return {
    month,
    currentMonth,
    isCurrentMonth: month === currentMonth,
    canGoNext: month < currentMonth,
    setMonth,
    previous: useCallback(() => setMonth((m) => shiftMonth(m, -1)), []),
    next: useCallback(() => setMonth((m) => (m < currentMonth ? shiftMonth(m, 1) : m)), [currentMonth]),
    goToCurrent: useCallback(() => setMonth(currentMonth), [currentMonth]),
    /** Jump to the month of a date (e.g. after adding an entry dated last month). */
    showDate: useCallback((date: string) => setMonth(date.slice(0, 7)), []),
  };
}

/** Category filter + search box for the expense list. */
export function useExpenseFilters() {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const reset = useCallback(() => {
    setFilter("all");
    setQuery("");
  }, []);
  /** Tapping the active category again clears the filter. */
  const toggleCategory = useCallback(
    (id: CategoryFilter) => setFilter((f) => (f === id ? "all" : id)),
    [],
  );
  return { filter, setFilter, toggleCategory, query, setQuery, reset };
}

/** Totals, comparisons and lists for one month, recomputed only when data changes. */
export function useMonthData(month: string, filter: CategoryFilter, query: string) {
  const expenses = useAppSelector((s) => s.expenses);
  const incomes = useAppSelector((s) => s.incomes);
  const attachments = useAppSelector((s) => s.attachments);
  const uploads = useAppSelector((s) => s.uploads);

  const summary = useMemo(() => summarizeMonth(expenses, incomes, month), [expenses, incomes, month]);
  const visibleExpenses = useMemo(
    () => filterExpenses(summary.expenses, filter, query),
    [summary.expenses, filter, query],
  );
  const dayGroups = useMemo(() => groupByDay(visibleExpenses), [visibleExpenses]);
  const mediaCounts = useMemo(() => countByExpense(attachments), [attachments]);
  const uploadingIds = useMemo(() => uploadingExpenseIds(uploads), [uploads]);

  return { summary, visibleExpenses, dayGroups, mediaCounts, uploadingIds };
}

export type PendingUndo =
  | { kind: "expense"; expense: Expense; attachments: Attachment[] }
  | { kind: "income"; income: Income };

/**
 * Deletes with an "Undo" window. When the window closes, a deleted expense's
 * pictures and videos are removed from storage for good.
 */
export function useUndoableDelete(windowMs = UNDO_WINDOW_MS) {
  const [pending, setPending] = useState<PendingUndo | null>(null);
  const pendingRef = useRef<PendingUndo | null>(null);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  const finalize = useCallback((p: PendingUndo | null) => {
    if (p?.kind === "expense" && p.attachments.length > 0) void purgeFiles(p.attachments.map((a) => a.path));
  }, []);

  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      finalize(pending);
      setPending(null);
    }, windowMs);
    return () => clearTimeout(t);
  }, [pending, windowMs, finalize]);

  const removeExpense = useCallback(
    async (expense: Expense) => {
      // A new delete ends the previous undo window early.
      finalize(pendingRef.current);
      setPending(null);
      const attachments = await deleteExpense(expense.id);
      if (attachments) setPending({ kind: "expense", expense, attachments });
    },
    [finalize],
  );

  const removeIncome = useCallback(
    async (income: Income) => {
      finalize(pendingRef.current);
      setPending(null);
      const removed = await deleteIncome(income.id);
      if (removed) setPending({ kind: "income", income: removed });
    },
    [finalize],
  );

  const undo = useCallback(() => {
    const p = pendingRef.current;
    if (!p) return;
    if (p.kind === "expense") void restoreExpense(p.expense, p.attachments);
    else void restoreIncome(p.income);
    setPending(null);
  }, []);

  /** Forget the pending undo (e.g. after resetting all data). */
  const clear = useCallback(() => setPending(null), []);

  const label = pending
    ? pending.kind === "expense"
      ? `Deleted “${pending.expense.description}”`
      : `Deleted income “${pending.income.description}”`
    : null;

  return { pending, label, removeExpense, removeIncome, undo, clear };
}
