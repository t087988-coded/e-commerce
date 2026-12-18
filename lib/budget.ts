import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { generateSampleExpenses, generateSampleIncomes } from "./sampleData";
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
  { id: "wife", name: "Wife", color: "#d946ef" },
  { id: "loans", name: "Loans", color: "#64748b" },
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


/* ---------- Income ---------- */

export const INCOME_SOURCES = [
  { id: "salary", name: "Salary & allowances", color: "#059669" },
  { id: "property", name: "Property", color: "#0d9488" },
  { id: "bonus", name: "Bonus & gifts", color: "#d97706" },
  { id: "investments", name: "Stocks & crypto", color: "#7c3aed" },
  { id: "other", name: "Other income", color: "#71717a" },
] as const;

export type IncomeSourceId = (typeof INCOME_SOURCES)[number]["id"];
export type IncomeSource = (typeof INCOME_SOURCES)[number];

export function getIncomeSource(id: string): IncomeSource {
  return INCOME_SOURCES.find((s) => s.id === id) ?? INCOME_SOURCES[INCOME_SOURCES.length - 1];
}

export type Income = {
  id: string;
  description: string;
  amount: number;
  source: IncomeSourceId;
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

/* ---------- Attachments (pictures & videos in the "media" bucket) ---------- */

export const MEDIA_BUCKET = "media";
/** Upload caps (also enforced in Supabase): 5 MB per picture, 20 MB per video, 50 MB for the whole bucket. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024;
export const MEDIA_TOTAL_BYTES = 50 * 1024 * 1024;
export const MEDIA_LIMITS_TEXT = "Pictures up to 5 MB, videos up to 20 MB, 50 MB in total";
export const ACCEPTED_MEDIA = "image/*,video/*";

export type Attachment = {
  id: string;
  expenseId: string;
  /** Object path inside the bucket: "<user id>/<expense id>/<file>" */
  path: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: number;
};

/** A file that is still uploading, shown with a spinner. */
export type PendingUpload = { tempId: string; expenseId: string; fileName: string; mimeType: string };

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isVideo(mimeType: string) {
  return mimeType.startsWith("video/");
}

/** Returns an error message if the file can't be attached, otherwise null. */
export function validateMediaFile(file: File): string | null {
  if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
    return `"${file.name}" is not a picture or video.`;
  }
  if (file.type.startsWith("image/") && file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}. Pictures can be up to 5 MB.`;
  }
  if (file.type.startsWith("video/") && file.size > MAX_VIDEO_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}. Videos can be up to 20 MB.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  return null;
}

/* ---------- Roles ---------- */

export type Role = "admin" | "customer";

/** One account as shown in the admin panel. */
export type AdminUser = {
  id: string;
  email: string;
  role: Role;
  createdAt: number;
  lastSignInAt: number | null;
  expenseCount: number;
  totalSpent: number;
  mediaBytes: number;
};

export type AdminExpense = {
  id: string;
  description: string;
  amount: number;
  category: CategoryId;
  date: string;
};

/* ---------- Supabase-backed store ---------- */

export type AppState = {
  /** "loading" until Supabase has told us whether someone is signed in. */
  auth: "loading" | "signedOut" | "signedIn";
  userId: string | null;
  email: string | null;
  /** "admin" or "customer"; null until loaded. */
  role: Role | null;
  /** Whether the signed-in user's data has been fetched. */
  data: "idle" | "loading" | "ready";
  expenses: Expense[];
  incomes: Income[];
  /** Monthly spending limit; null when not set */
  monthlyBudget: number | null;
  attachments: Attachment[];
  uploads: PendingUpload[];
  /** Bytes stored in the media bucket (all users); null until known. */
  mediaUsedBytes: number | null;
  /** Last error from Supabase, shown to the user until dismissed. */
  error: string | null;
};

const SIGNED_OUT: AppState = {
  auth: "signedOut",
  userId: null,
  email: null,
  role: null,
  data: "idle",
  expenses: [],
  incomes: [],
  monthlyBudget: null,
  attachments: [],
  uploads: [],
  mediaUsedBytes: null,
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

type AttachmentRow = {
  id: string;
  expense_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number | string;
  created_at: string;
};

function attachmentFromRow(r: AttachmentRow): Attachment {
  return {
    id: r.id,
    expenseId: r.expense_id,
    path: r.path,
    fileName: r.file_name,
    mimeType: r.mime_type,
    size: Number(r.size_bytes),
    createdAt: Date.parse(r.created_at),
  };
}

function attachmentToRow(a: Attachment) {
  return {
    id: a.id,
    expense_id: a.expenseId,
    path: a.path,
    file_name: a.fileName,
    mime_type: a.mimeType,
    size_bytes: a.size,
    created_at: new Date(a.createdAt).toISOString(),
  };
}

type IncomeRow = {
  id: string;
  description: string;
  amount: number | string;
  source: string;
  received_on: string;
  created_at: string;
};

function incomeFromRow(r: IncomeRow): Income {
  return {
    id: r.id,
    description: r.description,
    amount: Number(r.amount),
    source: getIncomeSource(r.source).id,
    date: r.received_on,
    createdAt: Date.parse(r.created_at),
  };
}

function incomeToRow(i: Income) {
  return {
    id: i.id,
    description: i.description,
    amount: i.amount,
    source: i.source,
    received_on: i.date,
    created_at: new Date(i.createdAt).toISOString(),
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

  const attachmentRows: AttachmentRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("expense_attachments")
      .select("id, expense_id, path, file_name, mime_type, size_bytes, created_at")
      .order("created_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return fail("Could not load your pictures and videos", error);
    attachmentRows.push(...(data as AttachmentRow[]));
    if (data.length < PAGE) break;
  }

  const incomeRows: IncomeRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("incomes")
      .select("id, description, amount, source, received_on, created_at")
      .order("received_on", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return fail("Could not load your income", error);
    incomeRows.push(...(data as IncomeRow[]));
    if (data.length < PAGE) break;
  }

  const { data: budget, error } = await sb.from("budgets").select("monthly_budget").maybeSingle();
  if (error) return fail("Could not load your budget", error);

  const { data: profile, error: profileError } = await sb
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) return fail("Could not load your role", profileError);

  // Ignore results if the user signed out or switched accounts meanwhile.
  if (state.userId !== userId) return;
  setState({
    data: "ready",
    role: profile?.role === "admin" ? "admin" : "customer",
    expenses: rows.map(fromRow),
    incomes: incomeRows.map(incomeFromRow),
    attachments: attachmentRows.map(attachmentFromRow),
    monthlyBudget: budget?.monthly_budget != null ? Number(budget.monthly_budget) : null,
  });
  void refreshMediaUsage();
}

/** Asks Supabase how full the media bucket is (one number, all users combined). */
export async function refreshMediaUsage(): Promise<number | null> {
  const { data, error } = await getSupabase().rpc("media_bucket_bytes");
  if (error) return null;
  const used = Number(data);
  setState({ mediaUsedBytes: used });
  return used;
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

/** Saves a new expense. Resolves to the saved expense, or null if saving failed. */
export async function addExpense(input: Omit<Expense, "id" | "createdAt">): Promise<Expense | null> {
  const expense: Expense = { ...input, id: newId(), createdAt: Date.now() };
  setState((s) => ({ expenses: [...s.expenses, expense] }));
  const { error } = await getSupabase().from("expenses").insert(toRow(expense));
  if (error) {
    setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== expense.id) }));
    fail("Could not save the expense", error);
    return null;
  }
  return expense;
}

/** Undo a delete: puts the expense and its attachment records back (the files were kept). */
export async function restoreExpense(expense: Expense, attachments: Attachment[] = []) {
  if (state.expenses.some((e) => e.id === expense.id)) return;
  setState((s) => ({ expenses: [...s.expenses, expense], attachments: [...s.attachments, ...attachments] }));
  const sb = getSupabase();
  const { error } = await sb.from("expenses").insert(toRow(expense));
  if (error) {
    setState((s) => ({
      expenses: s.expenses.filter((e) => e.id !== expense.id),
      attachments: s.attachments.filter((a) => a.expenseId !== expense.id),
    }));
    fail("Could not restore the expense", error);
    return;
  }
  if (attachments.length > 0) {
    const res = await sb.from("expense_attachments").insert(attachments.map(attachmentToRow));
    if (res.error) {
      setState((s) => ({ attachments: s.attachments.filter((a) => a.expenseId !== expense.id) }));
      fail("Restored the expense, but not its pictures and videos", res.error);
    }
  }
}

/**
 * Deletes an expense and its attachment records. The files themselves stay in storage
 * so the delete can be undone; call purgeFiles() once the undo window has passed.
 * Resolves to the attachments that belonged to the expense, or null if the delete failed.
 */
export async function deleteExpense(id: string): Promise<Attachment[] | null> {
  const removed = state.expenses.find((e) => e.id === id);
  if (!removed) return null;
  const removedAttachments = state.attachments.filter((a) => a.expenseId === id);
  setState((s) => ({
    expenses: s.expenses.filter((e) => e.id !== id),
    attachments: s.attachments.filter((a) => a.expenseId !== id),
  }));
  const { error } = await getSupabase().from("expenses").delete().eq("id", id);
  if (error) {
    setState((s) => ({
      expenses: [...s.expenses, removed],
      attachments: [...s.attachments, ...removedAttachments],
    }));
    fail("Could not delete the expense", error);
    return null;
  }
  return removedAttachments;
}

/** Saves new income. Resolves to true on success. */
export async function addIncome(input: Omit<Income, "id" | "createdAt">): Promise<boolean> {
  const income: Income = { ...input, id: newId(), createdAt: Date.now() };
  setState((s) => ({ incomes: [...s.incomes, income] }));
  const { error } = await getSupabase().from("incomes").insert(incomeToRow(income));
  if (error) {
    setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== income.id) }));
    fail("Could not save the income", error);
    return false;
  }
  return true;
}

/** Deletes income. Resolves to the removed entry (for undo), or null if it failed. */
export async function deleteIncome(id: string): Promise<Income | null> {
  const removed = state.incomes.find((i) => i.id === id);
  if (!removed) return null;
  setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== id) }));
  const { error } = await getSupabase().from("incomes").delete().eq("id", id);
  if (error) {
    setState((s) => ({ incomes: [...s.incomes, removed] }));
    fail("Could not delete the income", error);
    return null;
  }
  return removed;
}

/** Undo an income delete. */
export async function restoreIncome(income: Income) {
  if (state.incomes.some((i) => i.id === income.id)) return;
  setState((s) => ({ incomes: [...s.incomes, income] }));
  const { error } = await getSupabase().from("incomes").insert(incomeToRow(income));
  if (error) {
    setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== income.id) }));
    fail("Could not restore the income", error);
  }
}

/** Permanently removes files from the media bucket. */
export async function purgeFiles(paths: string[]) {
  const sb = getSupabase();
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await sb.storage.from(MEDIA_BUCKET).remove(paths.slice(i, i + 100));
    if (error) {
      fail("Could not delete some pictures and videos", error);
      break;
    }
  }
  void refreshMediaUsage();
}

/* ---------- Attachment actions ---------- */

/** Keeps letters, digits and a few safe characters so storage accepts the file name. */
function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.\-() ]+/g, "")
    .replace(/\s+/g, "-")
    .slice(-80);
  return cleaned.replace(/^[.-]+/, "") || "file";
}

/** Uploads pictures/videos to the media bucket and links them to an expense. */
export async function uploadAttachments(expenseId: string, files: File[]) {
  const userId = state.userId;
  if (!userId) return;
  const sb = getSupabase();

  const valid: File[] = [];
  const problems: string[] = [];
  for (const file of files) {
    const problem = validateMediaFile(file);
    if (problem) problems.push(problem);
    else valid.push(file);
  }
  // Keep within the bucket's 50 MB total: take files in order while they still fit.
  const used = (await refreshMediaUsage()) ?? state.mediaUsedBytes ?? 0;
  let free = MEDIA_TOTAL_BYTES - used;
  const fitting: File[] = [];
  for (const file of valid) {
    if (file.size <= free) {
      fitting.push(file);
      free -= file.size;
    } else {
      problems.push(
        `Not enough storage for "${file.name}" (${formatBytes(file.size)}): ${formatBytes(Math.max(free, 0))} left of 50 MB.`,
      );
    }
  }
  if (problems.length > 0) fail(problems.join(" "));

  await Promise.all(
    fitting.map(async (file) => {
      const id = newId();
      const pending: PendingUpload = { tempId: id, expenseId, fileName: file.name, mimeType: file.type };
      setState((s) => ({ uploads: [...s.uploads, pending] }));
      const done = () => setState((s) => ({ uploads: s.uploads.filter((u) => u.tempId !== id) }));

      const path = `${userId}/${expenseId}/${id}-${safeFileName(file.name)}`;
      const up = await sb.storage
        .from(MEDIA_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
      if (up.error) {
        done();
        return fail(`Could not upload "${file.name}"`, up.error);
      }

      const attachment: Attachment = {
        id,
        expenseId,
        path,
        fileName: file.name.slice(0, 255),
        mimeType: file.type,
        size: file.size,
        createdAt: Date.now(),
      };
      const ins = await sb.from("expense_attachments").insert(attachmentToRow(attachment));
      done();
      if (ins.error) {
        await sb.storage.from(MEDIA_BUCKET).remove([path]);
        return fail(`Could not save "${file.name}"`, ins.error);
      }
      setState((s) => ({ attachments: [...s.attachments, attachment] }));
    }),
  );
  void refreshMediaUsage();
}

export async function deleteAttachment(attachment: Attachment) {
  setState((s) => ({ attachments: s.attachments.filter((a) => a.id !== attachment.id) }));
  const sb = getSupabase();
  const { error } = await sb.from("expense_attachments").delete().eq("id", attachment.id);
  if (error) {
    setState((s) => ({ attachments: [...s.attachments, attachment] }));
    return fail("Could not delete the file", error);
  }
  await purgeFiles([attachment.path]);
}

/* Signed URLs: the bucket is private, so files are shown through short-lived links. */

const SIGNED_URL_SECONDS = 60 * 60;
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

/** Returns a map of path → temporary URL, reusing links that are still valid for 5+ minutes. */
export async function getSignedUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const result: Record<string, string> = {};
  const missing: string[] = [];
  for (const p of paths) {
    const hit = signedUrlCache.get(p);
    if (hit && hit.expiresAt - now > 5 * 60 * 1000) result[p] = hit.url;
    else missing.push(p);
  }
  if (missing.length > 0) {
    const { data, error } = await getSupabase()
      .storage.from(MEDIA_BUCKET)
      .createSignedUrls(missing, SIGNED_URL_SECONDS);
    if (error) {
      fail("Could not load pictures and videos", error);
      return result;
    }
    for (const item of data) {
      if (item.path && item.signedUrl) {
        signedUrlCache.set(item.path, { url: item.signedUrl, expiresAt: now + SIGNED_URL_SECONDS * 1000 });
        result[item.path] = item.signedUrl;
      }
    }
  }
  return result;
}

/* ---------- Admin (the database refuses these for customers) ---------- */

export async function adminListUsers(): Promise<AdminUser[] | string> {
  const { data, error } = await getSupabase().rpc("admin_list_users");
  if (error) return error.message;
  return (data as Record<string, string | number | null>[]).map((r) => ({
    id: String(r.id),
    email: String(r.email ?? ""),
    role: r.role === "admin" ? "admin" : "customer",
    createdAt: Date.parse(String(r.created_at)),
    lastSignInAt: r.last_sign_in_at ? Date.parse(String(r.last_sign_in_at)) : null,
    expenseCount: Number(r.expense_count),
    totalSpent: Number(r.total_spent),
    mediaBytes: Number(r.media_bytes),
  }));
}

export async function adminUserExpenses(userId: string): Promise<AdminExpense[] | string> {
  const { data, error } = await getSupabase().rpc("admin_user_expenses", { target: userId });
  if (error) return error.message;
  return (data as Record<string, string | number>[]).map((r) => ({
    id: String(r.id),
    description: String(r.description),
    amount: Number(r.amount),
    category: getCategory(String(r.category)).id,
    date: String(r.spent_on),
  }));
}

/** Returns an error message, or null on success. */
export async function adminSetRole(userId: string, role: Role): Promise<string | null> {
  const { error } = await getSupabase().rpc("admin_set_role", { target: userId, new_role: role });
  if (error) return error.message;
  if (userId === state.userId) setState({ role });
  return null;
}

/** Asks the suggest-category edge function (OpenRouter) for a category. */
export async function suggestCategory(
  description: string,
): Promise<{ category: CategoryId } | { error: string }> {
  const { data, error } = await getSupabase().functions.invoke("suggest-category", {
    body: { description },
  });
  if (error) return { error: "Couldn't get a suggestion right now." };
  const id = data?.category;
  return CATEGORIES.some((c) => c.id === id)
    ? { category: id as CategoryId }
    : { error: "Couldn't get a suggestion right now." };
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

/** Delete all of the signed-in user's expenses, income, pictures, videos and budget. */
export async function clearAllData() {
  const userId = state.userId;
  if (!userId) return;
  const sb = getSupabase();
  const paths = state.attachments.map((a) => a.path);
  const [a, b, c] = await Promise.all([
    sb.from("expenses").delete().eq("user_id", userId),
    sb.from("budgets").delete().eq("user_id", userId),
    sb.from("incomes").delete().eq("user_id", userId),
  ]);
  if (a.error || b.error || c.error) fail("Could not reset your data", a.error ?? b.error ?? c.error);
  else await purgeFiles(paths);
  await loadUserData(userId);
}

/** Replace the user's expenses, income, files and budget with sample data for this month and the two before it. */
export async function loadSampleData() {
  const userId = state.userId;
  if (!userId) return;
  const sb = getSupabase();
  setState({ data: "loading" });

  const paths = state.attachments.map((a) => a.path);
  const del = await sb.from("expenses").delete().eq("user_id", userId);
  if (del.error) {
    fail("Could not clear old expenses", del.error);
    return loadUserData(userId);
  }
  await purgeFiles(paths);
  const rows = generateSampleExpenses().map((e) => toRow({ ...e, id: newId() }));
  const ins = await sb.from("expenses").insert(rows);
  if (ins.error) fail("Could not add sample expenses", ins.error);
  const delInc = await sb.from("incomes").delete().eq("user_id", userId);
  if (delInc.error) fail("Could not clear old income", delInc.error);
  else {
    const incRows = generateSampleIncomes().map((i) => incomeToRow({ ...i, id: newId() }));
    const insInc = await sb.from("incomes").insert(incRows);
    if (insInc.error) fail("Could not add sample income", insInc.error);
  }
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
