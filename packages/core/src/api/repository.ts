/*
 * Every Supabase call the apps make, in one place. Functions here hold no state:
 * they resolve with data or throw an ApiError whose message can be shown to the user.
 */

import { CATEGORIES, MEDIA_BUCKET, type CategoryId } from "../domain/constants";
import type { AdminExpense, AdminUser, Attachment, Expense, Income, Role } from "../domain/types";
import { ApiError, getEmailRedirectTo, getSupabase } from "./client";
import {
  ATTACHMENT_COLUMNS,
  EXPENSE_COLUMNS,
  INCOME_COLUMNS,
  adminExpenseFromRow,
  adminUserFromRow,
  attachmentFromRow,
  attachmentToRow,
  expenseFromRow,
  expenseToRow,
  incomeFromRow,
  incomeToRow,
  type AttachmentRow,
  type ExpenseRow,
  type IncomeRow,
} from "./mappers";

const PAGE = 1000;

type PageResult<R> = PromiseLike<{ data: R[] | null; error: { message: string } | null }>;

/** Supabase returns at most 1000 rows per request; this keeps asking until it has them all. */
async function fetchAll<R>(context: string, page: (from: number, to: number) => PageResult<R>): Promise<R[]> {
  const rows: R[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new ApiError(context, error);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

function check(context: string, result: { error: { message: string } | null }) {
  if (result.error) throw new ApiError(context, result.error);
}

/* ---------- Auth ---------- */

export const authApi = {
  async signIn(email: string, password: string): Promise<void> {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw new ApiError(error.message);
  },

  /** Resolves to whether the email still needs confirming before the user can sign in. */
  async signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: getEmailRedirectTo() },
    });
    if (error) throw new ApiError(error.message);
    return { needsConfirmation: !data.session };
  },

  async signOut(): Promise<void> {
    check("Could not sign out", await getSupabase().auth.signOut());
  },
};

/* ---------- Everything a signed-in user owns ---------- */

export type UserData = {
  expenses: Expense[];
  incomes: Income[];
  attachments: Attachment[];
  monthlyBudget: number | null;
  role: Role;
};

export async function fetchUserData(userId: string): Promise<UserData> {
  const sb = getSupabase();
  const [expenseRows, incomeRows, attachmentRows, budget, profile] = await Promise.all([
    fetchAll<ExpenseRow>("Could not load your expenses", (from, to) =>
      sb.from("expenses").select(EXPENSE_COLUMNS).order("spent_on", { ascending: false }).order("id").range(from, to),
    ),
    fetchAll<IncomeRow>("Could not load your income", (from, to) =>
      sb.from("incomes").select(INCOME_COLUMNS).order("received_on", { ascending: false }).order("id").range(from, to),
    ),
    fetchAll<AttachmentRow>("Could not load your pictures and videos", (from, to) =>
      sb.from("expense_attachments").select(ATTACHMENT_COLUMNS).order("created_at").order("id").range(from, to),
    ),
    sb.from("budgets").select("monthly_budget").maybeSingle(),
    sb.from("profiles").select("role").eq("id", userId).maybeSingle(),
  ]);
  check("Could not load your budget", budget);
  check("Could not load your role", profile);

  return {
    expenses: expenseRows.map(expenseFromRow),
    incomes: incomeRows.map(incomeFromRow),
    attachments: attachmentRows.map(attachmentFromRow),
    monthlyBudget: budget.data?.monthly_budget != null ? Number(budget.data.monthly_budget) : null,
    role: profile.data?.role === "admin" ? "admin" : "customer",
  };
}

/* ---------- Expenses & income ---------- */

export const expensesApi = {
  async insert(expenses: Expense[], context = "Could not save the expense") {
    check(context, await getSupabase().from("expenses").insert(expenses.map(expenseToRow)));
  },
  async remove(id: string) {
    check("Could not delete the expense", await getSupabase().from("expenses").delete().eq("id", id));
  },
  async removeAllFor(userId: string) {
    check("Could not delete your expenses", await getSupabase().from("expenses").delete().eq("user_id", userId));
  },
};

export const incomesApi = {
  async insert(incomes: Income[], context = "Could not save the income") {
    check(context, await getSupabase().from("incomes").insert(incomes.map(incomeToRow)));
  },
  async remove(id: string) {
    check("Could not delete the income", await getSupabase().from("incomes").delete().eq("id", id));
  },
  async removeAllFor(userId: string) {
    check("Could not delete your income", await getSupabase().from("incomes").delete().eq("user_id", userId));
  },
};

export const budgetApi = {
  async save(userId: string, monthlyBudget: number | null) {
    check(
      "Could not save the budget",
      await getSupabase()
        .from("budgets")
        .upsert({ user_id: userId, monthly_budget: monthlyBudget, updated_at: new Date().toISOString() }),
    );
  },
  async removeFor(userId: string) {
    check("Could not delete your budget", await getSupabase().from("budgets").delete().eq("user_id", userId));
  },
};

/* ---------- Media (private bucket + expense_attachments table) ---------- */

export const mediaApi = {
  /** Bytes stored in the bucket by all users combined. */
  async usedBytes(): Promise<number> {
    const { data, error } = await getSupabase().rpc("media_bucket_bytes");
    if (error) throw new ApiError("Could not check storage", error);
    return Number(data);
  },

  async upload(path: string, body: Blob | ArrayBuffer, contentType: string) {
    const { error } = await getSupabase()
      .storage.from(MEDIA_BUCKET)
      .upload(path, body, { contentType, cacheControl: "3600", upsert: false });
    if (error) throw new ApiError("Upload failed", error);
  },

  async insertRecords(attachments: Attachment[], context = "Could not save the file") {
    check(context, await getSupabase().from("expense_attachments").insert(attachments.map(attachmentToRow)));
  },

  async deleteRecord(id: string) {
    check("Could not delete the file", await getSupabase().from("expense_attachments").delete().eq("id", id));
  },

  /** Permanently removes files, 100 at a time. */
  async removeFiles(paths: string[]) {
    const bucket = getSupabase().storage.from(MEDIA_BUCKET);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await bucket.remove(paths.slice(i, i + 100));
      if (error) throw new ApiError("Could not delete some pictures and videos", error);
    }
  },

  async signedUrls(paths: string[], seconds: number): Promise<{ path: string; url: string }[]> {
    const { data, error } = await getSupabase().storage.from(MEDIA_BUCKET).createSignedUrls(paths, seconds);
    if (error) throw new ApiError("Could not load pictures and videos", error);
    return data.flatMap((d) => (d.path && d.signedUrl ? [{ path: d.path, url: d.signedUrl }] : []));
  },
};

/* ---------- Admin (the database refuses these for customers) ---------- */

export const adminApi = {
  async listUsers(): Promise<AdminUser[]> {
    const { data, error } = await getSupabase().rpc("admin_list_users");
    if (error) throw new ApiError(error.message);
    return (data as Record<string, string | number | null>[]).map(adminUserFromRow);
  },
  async userExpenses(userId: string): Promise<AdminExpense[]> {
    const { data, error } = await getSupabase().rpc("admin_user_expenses", { target: userId });
    if (error) throw new ApiError(error.message);
    return (data as Record<string, string | number | null>[]).map(adminExpenseFromRow);
  },
  async setRole(userId: string, role: Role) {
    const { error } = await getSupabase().rpc("admin_set_role", { target: userId, new_role: role });
    if (error) throw new ApiError(error.message);
  },
};

/* ---------- AI ---------- */

/** Asks the suggest-category edge function (OpenRouter) for a category. */
export async function suggestCategory(description: string): Promise<CategoryId> {
  const { data, error } = await getSupabase().functions.invoke("suggest-category", { body: { description } });
  const id = data?.category;
  if (error || !CATEGORIES.some((c) => c.id === id)) {
    throw new ApiError("Couldn't get a suggestion right now.");
  }
  return id as CategoryId;
}
