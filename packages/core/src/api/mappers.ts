/* Convert between database rows (snake_case) and app objects (camelCase). */

import { getCategory, getIncomeSource } from "../domain/constants";
import type { AdminExpense, AdminUser, Attachment, Expense, Income } from "../domain/types";

export type ExpenseRow = {
  id: string;
  description: string;
  amount: number | string;
  category: string;
  spent_on: string;
  created_at: string;
};

export type IncomeRow = {
  id: string;
  description: string;
  amount: number | string;
  source: string;
  received_on: string;
  created_at: string;
};

export type AttachmentRow = {
  id: string;
  expense_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number | string;
  created_at: string;
};

export const EXPENSE_COLUMNS = "id, description, amount, category, spent_on, created_at";
export const INCOME_COLUMNS = "id, description, amount, source, received_on, created_at";
export const ATTACHMENT_COLUMNS = "id, expense_id, path, file_name, mime_type, size_bytes, created_at";

export function expenseFromRow(r: ExpenseRow): Expense {
  return {
    id: r.id,
    description: r.description,
    amount: Number(r.amount),
    category: getCategory(r.category).id,
    date: r.spent_on,
    createdAt: Date.parse(r.created_at),
  };
}

export function expenseToRow(e: Expense): ExpenseRow {
  return {
    id: e.id,
    description: e.description,
    amount: e.amount,
    category: e.category,
    spent_on: e.date,
    created_at: new Date(e.createdAt).toISOString(),
  };
}

export function incomeFromRow(r: IncomeRow): Income {
  return {
    id: r.id,
    description: r.description,
    amount: Number(r.amount),
    source: getIncomeSource(r.source).id,
    date: r.received_on,
    createdAt: Date.parse(r.created_at),
  };
}

export function incomeToRow(i: Income): IncomeRow {
  return {
    id: i.id,
    description: i.description,
    amount: i.amount,
    source: i.source,
    received_on: i.date,
    created_at: new Date(i.createdAt).toISOString(),
  };
}

export function attachmentFromRow(r: AttachmentRow): Attachment {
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

export function attachmentToRow(a: Attachment): AttachmentRow {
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

type Loose = Record<string, string | number | null>;

export function adminUserFromRow(r: Loose): AdminUser {
  return {
    id: String(r.id),
    email: String(r.email ?? ""),
    role: r.role === "admin" ? "admin" : "customer",
    createdAt: Date.parse(String(r.created_at)),
    lastSignInAt: r.last_sign_in_at ? Date.parse(String(r.last_sign_in_at)) : null,
    expenseCount: Number(r.expense_count),
    totalSpent: Number(r.total_spent),
    mediaBytes: Number(r.media_bytes),
  };
}

export function adminExpenseFromRow(r: Loose): AdminExpense {
  return {
    id: String(r.id),
    description: String(r.description),
    amount: Number(r.amount),
    category: getCategory(String(r.category)).id,
    date: String(r.spent_on),
  };
}
