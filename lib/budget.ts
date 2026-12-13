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

/** All amounts are in Kuwaiti dinar. */
export const CURRENCY = "KWD";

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

const EMPTY: BudgetData = { expenses: [], monthlyBudget: null };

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

export function clearAllData() {
  update(() => EMPTY);
}

/**
 * True when sample data should be loaded: on the first visit, or when the browser
 * still holds untouched sample data from before the app switched to KWD (that data
 * was saved with a `currency` field and USD-sized amounts).
 */
export function shouldLoadSampleData(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    const obj = JSON.parse(raw) as { currency?: unknown; expenses?: { id?: unknown }[] };
    return (
      obj.currency !== undefined &&
      obj.currency !== CURRENCY &&
      Array.isArray(obj.expenses) &&
      obj.expenses.every((e) => typeof e.id === "string" && e.id.startsWith("sample-"))
    );
  } catch {
    return false;
  }
}

/** Replace expenses and budget with sample data for this month and the two before it. */
export function loadSampleData() {
  update(() => ({ expenses: generateSampleExpenses(), monthlyBudget: 750 }));
}

/* ---------- Formatting ---------- */

const moneyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY });

/** Formats an amount in KWD, e.g. "KWD 12.500". */
export function formatMoney(n: number): string {
  return moneyFormatter.format(n);
}
