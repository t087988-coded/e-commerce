import type { CategoryId, IncomeSourceId } from "./constants";
import { toDateKey } from "./dates";
import type { Expense, Income } from "./types";

type Template = [day: number, description: string, category: CategoryId, amount: number];

// A typical month of spending in Kuwait, in KWD. Amounts vary a little from month to month.
const MONTHLY: Template[] = [
  [1, "Monthly rent", "housing", 350],
  [2, "Weekly groceries", "groceries", 24.5],
  [3, "Morning coffee", "food", 1.5],
  [4, "Petrol", "transport", 6],
  [5, "Electricity & water bill", "bills", 12],
  [6, "Lunch with coworkers", "food", 4.75],
  [8, "Internet bill", "bills", 15],
  [9, "Careem ride", "transport", 3.25],
  [10, "Movie night", "entertainment", 7],
  [11, "Pharmacy", "health", 4.5],
  [12, "Weekly groceries", "groceries", 21.75],
  [13, "Dinner out", "food", 14.5],
  [15, "Streaming subscription", "entertainment", 3.5],
  [16, "Weekly groceries", "groceries", 26.25],
  [17, "Online course", "education", 9],
  [18, "Taxi home", "transport", 2.5],
  [20, "Phone bill", "bills", 10],
  [21, "Weekend brunch", "food", 8.25],
  [23, "Gym membership", "health", 25],
  [24, "Books", "education", 9.75],
  [26, "Weekly groceries", "groceries", 23],
  [27, "Concert tickets", "entertainment", 20],
  [28, "Coffee beans", "groceries", 4.5],
  [29, "Birthday gift", "shopping", 15],
];

// One-off expenses, keyed by how many months ago (0 = this month).
const EXTRAS: Record<number, Template[]> = {
  0: [
    [7, "Holiday gifts", "shopping", 35],
    [11, "Winter jacket", "shopping", 28],
  ],
  1: [
    [14, "Weekend trip – hotel", "travel", 75],
    [15, "Weekend trip – flight", "travel", 60],
    [22, "New headphones", "shopping", 40],
  ],
  2: [
    [14, "Doctor visit", "health", 20],
    [19, "Clothes shopping", "shopping", 45],
    [25, "Car service", "transport", 35],
  ],
};

/** Expenses for this month (up to today) and the two months before it. */
export function generateSampleExpenses(today = new Date()): Omit<Expense, "id">[] {
  const todayKey = toDateKey(today);
  const out: Omit<Expense, "id">[] = [];

  for (let monthsAgo = 2; monthsAgo >= 0; monthsAgo--) {
    const first = new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1);
    const y = first.getFullYear();
    const m = first.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    [...MONTHLY, ...(EXTRAS[monthsAgo] ?? [])].forEach(([day, description, category, base], i) => {
      if (day > daysInMonth) return;
      const date = new Date(y, m, day, 12);
      const dateKey = toDateKey(date);
      if (dateKey > todayKey) return;

      // Fixed costs stay the same; everything else drifts ±10% so months differ.
      const fixed = category === "housing" || category === "bills" || /subscription|membership/.test(description);
      const drift = fixed ? 1 : 1 + (((monthsAgo * 7 + i * 3) % 9) - 4) / 40;

      out.push({
        description,
        category,
        amount: Math.round(base * drift * 20) / 20, // nearest 0.050 KWD
        date: dateKey,
        createdAt: date.getTime() + i,
      });
    });
  }

  return out;
}

/** Income for this month (up to today) and the two months before it. */
export function generateSampleIncomes(today = new Date()): Omit<Income, "id">[] {
  const todayKey = toDateKey(today);
  const out: Omit<Income, "id">[] = [];
  const templates: [day: number, description: string, source: IncomeSourceId, amount: number][] = [
    [1, "Monthly salary", "salary", 1250],
    [15, "Freelance project", "other", 180],
  ];
  for (let monthsAgo = 2; monthsAgo >= 0; monthsAgo--) {
    const first = new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1);
    templates.forEach(([day, description, source, amount], i) => {
      if (monthsAgo === 0 && source === "other") return;
      const date = new Date(first.getFullYear(), first.getMonth(), day, 12);
      const dateKey = toDateKey(date);
      if (dateKey > todayKey) return;
      out.push({ description, source, amount, date: dateKey, createdAt: date.getTime() + i });
    });
  }
  return out;
}
