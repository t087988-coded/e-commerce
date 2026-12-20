/* Pure calculations over expenses and income. No React, no Supabase: easy to test and reuse. */

import { getCategory, getIncomeSource, type Category, type CategoryId, type IncomeSource } from "./constants";
import { byNewest, daysInMonth, shiftMonth, toMonthKey } from "./dates";
import type { Attachment, Expense, Income, PendingUpload } from "./types";

export type CategoryTotal = { category: Category; total: number; count: number };
export type SourceTotal = { source: IncomeSource; total: number };
export type DayGroup = { date: string; items: Expense[]; total: number };
export type CategoryFilter = CategoryId | "all";

export const sum = (items: { amount: number }[]) => items.reduce((s, i) => s + i.amount, 0);

export function inMonth<T extends { date: string }>(items: T[], monthKey: string): T[] {
  return items.filter((i) => i.date.startsWith(monthKey));
}

/** Spending per category, largest first. */
export function totalsByCategory(expenses: Expense[]): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>();
  for (const e of expenses) {
    const row = map.get(e.category) ?? { category: getCategory(e.category), total: 0, count: 0 };
    row.total += e.amount;
    row.count += 1;
    map.set(e.category, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Income per source, largest first. */
export function totalsBySource(incomes: Income[]): SourceTotal[] {
  const map = new Map<string, SourceTotal>();
  for (const i of incomes) {
    const row = map.get(i.source) ?? { source: getIncomeSource(i.source), total: 0 };
    row.total += i.amount;
    map.set(i.source, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Applies the category filter and search box, newest first. */
export function filterExpenses(expenses: Expense[], filter: CategoryFilter, query: string): Expense[] {
  const q = query.trim().toLowerCase();
  return expenses
    .filter((e) => filter === "all" || e.category === filter)
    .filter((e) => !q || e.description.toLowerCase().includes(q))
    .sort(byNewest);
}

/** Groups expenses that are already sorted newest first by day. */
export function groupByDay(sorted: Expense[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const e of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.date === e.date) {
      last.items.push(e);
      last.total += e.amount;
    } else {
      groups.push({ date: e.date, items: [e], total: e.amount });
    }
  }
  return groups;
}

export type MonthSummary = {
  month: string;
  isCurrentMonth: boolean;
  previousMonth: string;
  expenses: Expense[];
  incomes: Income[];
  spent: number;
  income: number;
  /** income - spent; negative means overspent */
  leftOver: number;
  /** Share of income saved, 0–100; null without income */
  savedPct: number | null;
  /** % change in spending vs the previous month; null without data */
  changePct: number | null;
  /** Average spend per day: days so far for this month, all days for past months */
  dailyAverage: number;
  categoryTotals: CategoryTotal[];
};

export function summarizeMonth(
  allExpenses: Expense[],
  allIncomes: Income[],
  month: string,
  today: Date = new Date(),
): MonthSummary {
  const currentMonth = toMonthKey(today);
  const previousMonth = shiftMonth(month, -1);
  const expenses = inMonth(allExpenses, month);
  const incomes = inMonth(allIncomes, month);
  const spent = sum(expenses);
  const income = sum(incomes);
  const previousSpent = sum(inMonth(allExpenses, previousMonth));
  const daysCounted =
    month === currentMonth ? today.getDate() : month < currentMonth ? daysInMonth(month) : 0;

  return {
    month,
    isCurrentMonth: month === currentMonth,
    previousMonth,
    expenses,
    incomes,
    spent,
    income,
    leftOver: income - spent,
    savedPct: income > 0 ? ((income - spent) / income) * 100 : null,
    changePct: previousSpent > 0 ? ((spent - previousSpent) / previousSpent) * 100 : null,
    dailyAverage: daysCounted > 0 ? spent / daysCounted : 0,
    categoryTotals: totalsByCategory(expenses),
  };
}

export type BudgetStatus = {
  remaining: number;
  over: boolean;
  /** Spent as % of the budget, uncapped */
  usedPct: number;
  /** For progress bars: capped at 100 */
  barPct: number;
  level: "ok" | "warning" | "over";
};

export function budgetStatus(budget: number, spent: number): BudgetStatus {
  const remaining = budget - spent;
  const usedPct = (spent / budget) * 100;
  const over = remaining < 0;
  return {
    remaining,
    over,
    usedPct,
    barPct: Math.min(usedPct, 100),
    level: over ? "over" : usedPct >= 80 ? "warning" : "ok",
  };
}

/** Number of attachments per expense id. */
export function countByExpense(attachments: Attachment[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const a of attachments) counts[a.expenseId] = (counts[a.expenseId] ?? 0) + 1;
  return counts;
}

export function uploadingExpenseIds(uploads: PendingUpload[]): Set<string> {
  return new Set(uploads.map((u) => u.expenseId));
}
