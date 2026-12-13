import { useSyncExternalStore } from "react";
import { generateSampleExpenses } from "./sampleData";

/* ---------- Types & constants ---------- */

export const CATEGORIES = [
  { id: "food", name: "Food & Dining", color: "#f97316" },
  { id: "groceries", name: "Groceries", color: "#84cc16" },
  { id: "transport", name: "Transport", color: "#0ea5e9" },
  { id: "housing", name: "Rent & Housing", color: "#6366f1" },
  { id: "bills", name: "Bills & Utilities", color: "#eab308" },
  { id: "shopping", name: "Shopping", color: "#ec4899" },
  { id: "health", name: "Health", color: "#ef4444" },
  { id: "entertainment", name: "Entertainment", color: "#a855f7" },
  { id: "education", name: "Education", color: "#14b8a6" },
  { id: "travel", name: "Travel", color: "#06b6d4" },
  { id: "other", name: "Other", color: "#71717a" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type Category = (typeof CATEGORIES)[number];

const CATEGORY_BY_ID = new Map<string, Category>(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: string): Category {
  return CATEGORY_BY_ID.get(id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export const CURRENCIES = ["USD", "EUR", "GBP", "KWD", "SAR", "AED", "QAR", "BHD", "OMR", "EGP"] as const;

export type Expense = {
  id: string;
  description: string;
  amount: number;
  category: CategoryId;
  /** Local calendar date, YYYY-MM-DD */
  date: string;
  createdAt: number;
};

export type BudgetData = {
  expenses: Expense[];
  /** Monthly spending limit; null when not set */
  monthlyBudget: number | null;
  currency: string;
};

/* ---------- Date helpers (local time, no timezone drift) ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  return toMonthKey(new Date(y, m - 1 + delta, 1));
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d ?? 1);
}

/* ---------- localStorage-backed store ---------- */

const STORAGE_KEY = "budget-tracker:v1";

const EMPTY: BudgetData = { expenses: [], monthlyBudget: null, currency: "USD" };

let cachedRaw: string | null | undefined;
let cachedData: BudgetData = EMPTY;
const listeners = new Set<() => void>();

function isExpense(x: unknown): x is Expense {
  if (!x || typeof x !== "object") return false;
  const e = x as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    typeof e.description === "string" &&
    typeof e.amount === "number" &&
    Number.isFinite(e.amount) &&
    typeof e.category === "string" &&
    typeof e.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(e.date)
  );
}

function parse(raw: string | null): BudgetData {
  if (!raw) return EMPTY;
  try {
    const obj = JSON.parse(raw) as Partial<BudgetData>;
    return {
      expenses: Array.isArray(obj.expenses)
        ? obj.expenses.filter(isExpense).map((e) => ({
            ...e,
            category: getCategory(e.category).id,
            createdAt: typeof e.createdAt === "number" ? e.createdAt : 0,
          }))
        : [],
      monthlyBudget:
        typeof obj.monthlyBudget === "number" && obj.monthlyBudget > 0 ? obj.monthlyBudget : null,
      currency: typeof obj.currency === "string" ? obj.currency : EMPTY.currency,
    };
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): BudgetData {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage unavailable (e.g. blocked by privacy settings): keep in-memory data.
    return cachedData;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedData = parse(raw);
  }
  return cachedData;
}

function getServerSnapshot(): BudgetData {
  return EMPTY;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  // Keep multiple open tabs in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function update(fn: (prev: BudgetData) => BudgetData) {
  const next = fn(getSnapshot());
  const raw = JSON.stringify(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
  } catch {
    // Could not persist (quota or blocked); still update in memory for this session.
    cachedRaw = undefined;
  }
  cachedData = next;
  listeners.forEach((l) => l());
}

export function useBudgetData(): BudgetData {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function addExpense(input: Omit<Expense, "id" | "createdAt">): Expense {
  const expense: Expense = { ...input, id: newId(), createdAt: Date.now() };
  update((d) => ({ ...d, expenses: [...d.expenses, expense] }));
  return expense;
}

export function restoreExpense(expense: Expense) {
  update((d) =>
    d.expenses.some((e) => e.id === expense.id) ? d : { ...d, expenses: [...d.expenses, expense] },
  );
}

export function deleteExpense(id: string) {
  update((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
}

export function setMonthlyBudget(amount: number | null) {
  update((d) => ({ ...d, monthlyBudget: amount && amount > 0 ? amount : null }));
}

export function setCurrency(currency: string) {
  update((d) => ({ ...d, currency }));
}

export function clearAllData() {
  update(() => EMPTY);
}

/** True when this browser has never saved any Budget Tracker data. */
export function isFirstVisit(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === null;
  } catch {
    return false;
  }
}

/** Replace the expenses with sample data for this month and the two before it. */
export function loadSampleData() {
  update((d) => ({
    ...d,
    expenses: generateSampleExpenses(),
    monthlyBudget: d.monthlyBudget ?? 2500,
  }));
}

/* ---------- Formatting ---------- */

export function makeMoneyFormatter(currency: string) {
  try {
    const f = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (n: number) => f.format(n);
  } catch {
    const f = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 3 });
    return (n: number) => `${f.format(n)} ${currency}`;
  }
}
