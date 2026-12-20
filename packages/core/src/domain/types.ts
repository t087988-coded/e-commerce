import type { CategoryId, IncomeSourceId } from "./constants";

export type Expense = {
  id: string;
  description: string;
  amount: number;
  category: CategoryId;
  /** Local calendar date, YYYY-MM-DD */
  date: string;
  createdAt: number;
};

export type Income = {
  id: string;
  description: string;
  amount: number;
  source: IncomeSourceId;
  /** Local calendar date, YYYY-MM-DD */
  date: string;
  createdAt: number;
};

export type NewExpense = Omit<Expense, "id" | "createdAt">;
export type NewIncome = Omit<Income, "id" | "createdAt">;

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

/**
 * A picture or video picked on any platform. The web passes a File (see `fromWebFile`);
 * mobile builds one from an image-picker asset and reads its bytes only when uploading.
 */
export type MediaFile = {
  name: string;
  type: string;
  size: number;
  read: () => Promise<Blob | ArrayBuffer>;
};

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
