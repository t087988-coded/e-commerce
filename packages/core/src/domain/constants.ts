/** Spending categories. Add new ones here (and in a Supabase migration); both apps pick them up. */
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

/** Looks up a category, falling back to "Other" for unknown ids. */
export function getCategory(id: string): Category {
  return CATEGORY_BY_ID.get(id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export const INCOME_SOURCES = [
  { id: "salary", name: "Salary & allowances", color: "#059669" },
  { id: "property", name: "Property", color: "#0d9488" },
  { id: "bonus", name: "Bonus & gifts", color: "#d97706" },
  { id: "investments", name: "Stocks & crypto", color: "#7c3aed" },
  { id: "other", name: "Other income", color: "#71717a" },
] as const;

export type IncomeSourceId = (typeof INCOME_SOURCES)[number]["id"];
export type IncomeSource = (typeof INCOME_SOURCES)[number];

const SOURCE_BY_ID = new Map<string, IncomeSource>(INCOME_SOURCES.map((s) => [s.id, s]));

export function getIncomeSource(id: string): IncomeSource {
  return SOURCE_BY_ID.get(id) ?? INCOME_SOURCES[INCOME_SOURCES.length - 1];
}

/** All amounts are in Kuwaiti dinar (3 decimal places). */
export const CURRENCY = "KWD";

/* ---------- Attachments (pictures & videos in the private "media" bucket) ---------- */

export const MEDIA_BUCKET = "media";
/** Upload caps (also enforced in Supabase). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024;
export const MEDIA_TOTAL_BYTES = 50 * 1024 * 1024;
export const MEDIA_LIMITS_TEXT = "Pictures up to 5 MB, videos up to 20 MB, 50 MB in total";
export const ACCEPTED_MEDIA = "image/*,video/*";

/** How long the "Undo" toast stays after a delete. */
export const UNDO_WINDOW_MS = 6000;

export const MAX_DESCRIPTION_LENGTH = 80;
