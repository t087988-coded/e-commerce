/*
 * Everything that changes data. Updates are optimistic: the screen changes first,
 * then Supabase is called, and the change is rolled back (with an error banner) if it fails.
 */

import { authApi, budgetApi, expensesApi, incomesApi, mediaApi } from "../api/repository";
import { errorMessage } from "../api/client";
import { generateSampleExpenses, generateSampleIncomes } from "../domain/sampleData";
import type { Attachment, Expense, Income, NewExpense, NewIncome } from "../domain/types";
import { newId } from "../utils/id";
import { loadUserData, refreshMediaUsage } from "./session";
import { getState, reportError, setState } from "./state";

/* ---------- Auth ---------- */

/** Resolves to an error message, or null on success. */
export async function signIn(email: string, password: string): Promise<string | null> {
  try {
    await authApi.signIn(email, password);
    return null;
  } catch (err) {
    return errorMessage(err);
  }
}

export async function signUp(
  email: string,
  password: string,
): Promise<{ error: string | null; needsConfirmation: boolean }> {
  try {
    const { needsConfirmation } = await authApi.signUp(email, password);
    return { error: null, needsConfirmation };
  } catch (err) {
    return { error: errorMessage(err), needsConfirmation: false };
  }
}

export async function signOut(): Promise<void> {
  try {
    await authApi.signOut();
  } catch (err) {
    reportError(err);
  }
}

/* ---------- Expenses ---------- */

/** Saves a new expense. Resolves to the saved expense, or null if saving failed. */
export async function addExpense(input: NewExpense): Promise<Expense | null> {
  const expense: Expense = { ...input, id: newId(), createdAt: Date.now() };
  setState((s) => ({ expenses: [...s.expenses, expense] }));
  try {
    await expensesApi.insert([expense]);
    return expense;
  } catch (err) {
    setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== expense.id) }));
    reportError(err);
    return null;
  }
}

/**
 * Deletes an expense and its attachment records. The files stay in storage so the delete
 * can be undone; call purgeFiles() once the undo window has passed.
 * Resolves to the attachments that belonged to the expense, or null if the delete failed.
 */
export async function deleteExpense(id: string): Promise<Attachment[] | null> {
  const { expenses, attachments } = getState();
  const removed = expenses.find((e) => e.id === id);
  if (!removed) return null;
  const removedAttachments = attachments.filter((a) => a.expenseId === id);
  setState((s) => ({
    expenses: s.expenses.filter((e) => e.id !== id),
    attachments: s.attachments.filter((a) => a.expenseId !== id),
  }));
  try {
    await expensesApi.remove(id);
    return removedAttachments;
  } catch (err) {
    setState((s) => ({
      expenses: [...s.expenses, removed],
      attachments: [...s.attachments, ...removedAttachments],
    }));
    reportError(err);
    return null;
  }
}

/** Undo a delete: puts the expense and its attachment records back (the files were kept). */
export async function restoreExpense(expense: Expense, attachments: Attachment[] = []): Promise<void> {
  if (getState().expenses.some((e) => e.id === expense.id)) return;
  setState((s) => ({ expenses: [...s.expenses, expense], attachments: [...s.attachments, ...attachments] }));
  try {
    await expensesApi.insert([expense], "Could not restore the expense");
  } catch (err) {
    setState((s) => ({
      expenses: s.expenses.filter((e) => e.id !== expense.id),
      attachments: s.attachments.filter((a) => a.expenseId !== expense.id),
    }));
    return reportError(err);
  }
  if (attachments.length === 0) return;
  try {
    await mediaApi.insertRecords(attachments, "Restored the expense, but not its pictures and videos");
  } catch (err) {
    setState((s) => ({ attachments: s.attachments.filter((a) => a.expenseId !== expense.id) }));
    reportError(err);
  }
}

/* ---------- Income ---------- */

/** Saves new income. Resolves to true on success. */
export async function addIncome(input: NewIncome): Promise<boolean> {
  const income: Income = { ...input, id: newId(), createdAt: Date.now() };
  setState((s) => ({ incomes: [...s.incomes, income] }));
  try {
    await incomesApi.insert([income]);
    return true;
  } catch (err) {
    setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== income.id) }));
    reportError(err);
    return false;
  }
}

/** Deletes income. Resolves to the removed entry (for undo), or null if it failed. */
export async function deleteIncome(id: string): Promise<Income | null> {
  const removed = getState().incomes.find((i) => i.id === id);
  if (!removed) return null;
  setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== id) }));
  try {
    await incomesApi.remove(id);
    return removed;
  } catch (err) {
    setState((s) => ({ incomes: [...s.incomes, removed] }));
    reportError(err);
    return null;
  }
}

export async function restoreIncome(income: Income): Promise<void> {
  if (getState().incomes.some((i) => i.id === income.id)) return;
  setState((s) => ({ incomes: [...s.incomes, income] }));
  try {
    await incomesApi.insert([income], "Could not restore the income");
  } catch (err) {
    setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== income.id) }));
    reportError(err);
  }
}

/* ---------- Budget ---------- */

export async function setMonthlyBudget(amount: number | null): Promise<void> {
  const { userId, monthlyBudget: previous } = getState();
  if (!userId) return;
  const next = amount && amount > 0 ? amount : null;
  setState({ monthlyBudget: next });
  try {
    await budgetApi.save(userId, next);
  } catch (err) {
    setState({ monthlyBudget: previous });
    reportError(err);
  }
}

/* ---------- Whole-account actions ---------- */

/** Permanently removes files from the media bucket. */
export async function purgeFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    await mediaApi.removeFiles(paths);
  } catch (err) {
    reportError(err);
  }
  void refreshMediaUsage();
}

/** Deletes all of the signed-in user's expenses, income, pictures, videos and budget. */
export async function clearAllData(): Promise<void> {
  const { userId, attachments } = getState();
  if (!userId) return;
  try {
    await Promise.all([
      expensesApi.removeAllFor(userId),
      budgetApi.removeFor(userId),
      incomesApi.removeAllFor(userId),
    ]);
    await purgeFiles(attachments.map((a) => a.path));
  } catch (err) {
    reportError(err);
  }
  await loadUserData(userId);
}

/** Replaces the user's data with sample data for this month and the two before it. */
export async function loadSampleData(): Promise<void> {
  const { userId, attachments } = getState();
  if (!userId) return;
  setState({ data: "loading" });
  try {
    await expensesApi.removeAllFor(userId);
    await purgeFiles(attachments.map((a) => a.path));
    await expensesApi.insert(
      generateSampleExpenses().map((e) => ({ ...e, id: newId() })),
      "Could not add sample expenses",
    );
    await incomesApi.removeAllFor(userId);
    await incomesApi.insert(
      generateSampleIncomes().map((i) => ({ ...i, id: newId() })),
      "Could not add sample income",
    );
    await budgetApi.save(userId, 750);
  } catch (err) {
    reportError(err);
  }
  await loadUserData(userId);
}
