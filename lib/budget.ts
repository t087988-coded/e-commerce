import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { generateSampleExpenses } from "./sampleData";
import { getSupabase } from "./supabase";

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

/* ---------- Supabase-backed store ---------- */

export type AppState = {
  /** "loading" until Supabase has told us whether someone is signed in. */
  auth: "loading" | "signedOut" | "signedIn";
  userId: string | null;
  email: string | null;
  /** Whether the signed-in user's data has been fetched. */
  data: "idle" | "loading" | "ready";
  expenses: Expense[];
  /** Monthly spending limit; null when not set */
  monthlyBudget: number | null;
  /** Last error from Supabase, shown to the user until dismissed. */
  error: string | null;
};

const SIGNED_OUT: AppState = {
  auth: "signedOut",
  userId: null,
  email: null,
  data: "idle",
  expenses: [],
  monthlyBudget: null,
  error: null,
};

const SERVER_STATE: AppState = { ...SIGNED_OUT, auth: "loading" };

let state: AppState = SERVER_STATE;
const listeners = new Set<() => void>();
let started = false;

function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  listeners.forEach((l) => l());
}

function fail(message: string, err?: { message?: string } | null) {
  setState({ error: err?.message ? `${message}: ${err.message}` : message });
}

export function dismissError() {
  setState({ error: null });
}

type ExpenseRow = {
  id: string;
  description: string;
  amount: number | string;
  category: string;
  spent_on: string;
  created_at: string;
};

function fromRow(r: ExpenseRow): Expense {
  return {
    id: r.id,
    description: r.description,
    amount: Number(r.amount),
    category: getCategory(r.category).id,
    date: r.spent_on,
    createdAt: Date.parse(r.created_at),
  };
}

function toRow(e: Expense) {
  return {
    id: e.id,
    description: e.description,
    amount: e.amount,
    category: e.category,
    spent_on: e.date,
    created_at: new Date(e.createdAt).toISOString(),
  };
}

const PAGE = 1000;

async function loadUserData(userId: string) {
  const sb = getSupabase();
  setState({ data: "loading" });

  const rows: ExpenseRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("expenses")
      .select("id, description, amount, category, spent_on, created_at")
      .order("spent_on", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return fail("Could not load your expenses", error);
    rows.push(...(data as ExpenseRow[]));
    if (data.length < PAGE) break;
  }

  const { data: budget, error } = await sb.from("budgets").select("monthly_budget").maybeSingle();
  if (error) return fail("Could not load your budget", error);

  // Ignore results if the user signed out or switched accounts meanwhile.
  if (state.userId !== userId) return;
  setState({
    data: "ready",
    expenses: rows.map(fromRow),
    monthlyBudget: budget?.monthly_budget != null ? Number(budget.monthly_budget) : null,
  });
}

function onSession(session: Session | null) {
  const user = session?.user ?? null;
  if (!user) {
    setState(SIGNED_OUT);
    return;
  }
  if (state.userId === user.id) {
    setState({ auth: "signedIn", email: user.email ?? null });
    return;
  }
  setState({ ...SIGNED_OUT, auth: "signedIn", userId: user.id, email: user.email ?? null });
  // Run outside the auth callback: Supabase calls made inside it can deadlock.
  setTimeout(() => void loadUserData(user.id), 0);
}

function start() {
  if (started) return;
  started = true;
  const sb = getSupabase();
  sb.auth.onAuthStateChange((_event, session) => onSession(session));
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  start();
  return () => {
    listeners.delete(callback);
  };
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
}

/* ---------- Auth ---------- */

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  return error ? error.message : null;
}

/** Returns an error message, or null plus whether the email still needs confirming. */
export async function signUp(
  email: string,
  password: string,
): Promise<{ error: string | null; needsConfirmation: boolean }> {
  const { data, error } = await getSupabase().auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) return { error: error.message, needsConfirmation: false };
  return { error: null, needsConfirmation: !data.session };
}

export async function signOut() {
  const { error } = await getSupabase().auth.signOut();
  if (error) fail("Could not sign out", error);
}

/* ---------- Data actions (optimistic: update the screen first, roll back on error) ---------- */

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // RFC 4122 v4 fallback for non-secure contexts.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function addExpense(input: Omit<Expense, "id" | "createdAt">) {
  const expense: Expense = { ...input, id: newId(), createdAt: Date.now() };
  setState((s) => ({ expenses: [...s.expenses, expense] }));
  const { error } = await getSupabase().from("expenses").insert(toRow(expense));
  if (error) {
    setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== expense.id) }));
    fail("Could not save the expense", error);
  }
}

export async function restoreExpense(expense: Expense) {
  if (state.expenses.some((e) => e.id === expense.id)) return;
  setState((s) => ({ expenses: [...s.expenses, expense] }));
  const { error } = await getSupabase().from("expenses").insert(toRow(expense));
  if (error) {
    setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== expense.id) }));
    fail("Could not restore the expense", error);
  }
}

export async function deleteExpense(id: string) {
  const removed = state.expenses.find((e) => e.id === id);
  if (!removed) return;
  setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) }));
  const { error } = await getSupabase().from("expenses").delete().eq("id", id);
  if (error) {
    setState((s) => ({ expenses: [...s.expenses, removed] }));
    fail("Could not delete the expense", error);
  }
}

export async function setMonthlyBudget(amount: number | null) {
  const userId = state.userId;
  if (!userId) return;
  const previous = state.monthlyBudget;
  const next = amount && amount > 0 ? amount : null;
  setState({ monthlyBudget: next });
  const { error } = await getSupabase()
    .from("budgets")
    .upsert({ user_id: userId, monthly_budget: next, updated_at: new Date().toISOString() });
  if (error) {
    setState({ monthlyBudget: previous });
    fail("Could not save the budget", error);
  }
}

/** Delete all of the signed-in user's expenses and their budget. */
export async function clearAllData() {
  const userId = state.userId;
  if (!userId) return;
  const sb = getSupabase();
  const [a, b] = await Promise.all([
    sb.from("expenses").delete().eq("user_id", userId),
    sb.from("budgets").delete().eq("user_id", userId),
  ]);
  if (a.error || b.error) fail("Could not reset your data", a.error ?? b.error);
  await loadUserData(userId);
}

/** Replace the user's expenses and budget with sample data for this month and the two before it. */
export async function loadSampleData() {
  const userId = state.userId;
  if (!userId) return;
  const sb = getSupabase();
  setState({ data: "loading" });

  const del = await sb.from("expenses").delete().eq("user_id", userId);
  if (del.error) {
    fail("Could not clear old expenses", del.error);
    return loadUserData(userId);
  }
  const rows = generateSampleExpenses().map((e) => toRow({ ...e, id: newId() }));
  const ins = await sb.from("expenses").insert(rows);
  if (ins.error) fail("Could not add sample expenses", ins.error);
  const bud = await sb
    .from("budgets")
    .upsert({ user_id: userId, monthly_budget: 750, updated_at: new Date().toISOString() });
  if (bud.error) fail("Could not set the sample budget", bud.error);

  await loadUserData(userId);
}

/* ---------- Formatting ---------- */

const moneyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY });

/** Formats an amount in KWD, e.g. "KWD 12.500". */
export function formatMoney(n: number): string {
  return moneyFormatter.format(n);
}
