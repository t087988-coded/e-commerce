import { toDateKey, type CategoryId, type Expense } from "./budget";

type Template = [day: number, description: string, category: CategoryId, amount: number];

// A typical month of spending. Amounts vary a little from month to month.
const MONTHLY: Template[] = [
  [1, "Monthly rent", "housing", 1200],
  [2, "Weekly groceries", "groceries", 86.4],
  [3, "Morning coffee", "food", 4.75],
  [4, "Metro card top-up", "transport", 40],
  [5, "Electricity bill", "bills", 72.3],
  [6, "Lunch with coworkers", "food", 18.9],
  [8, "Internet bill", "bills", 45],
  [9, "Gas refill", "transport", 38.6],
  [10, "Movie night", "entertainment", 24],
  [11, "Pharmacy", "health", 15.2],
  [12, "Weekly groceries", "groceries", 74.85],
  [13, "Dinner out", "food", 52.8],
  [15, "Streaming subscription", "entertainment", 15.99],
  [16, "Weekly groceries", "groceries", 92.15],
  [17, "Online course", "education", 29],
  [18, "Taxi home", "transport", 14.5],
  [20, "Phone bill", "bills", 35],
  [21, "Weekend brunch", "food", 27.4],
  [23, "Gym membership", "health", 40],
  [24, "Books", "education", 32.75],
  [26, "Weekly groceries", "groceries", 78.3],
  [27, "Concert tickets", "entertainment", 65],
  [28, "Coffee beans", "groceries", 16.5],
  [29, "Birthday gift", "shopping", 45],
];

// One-off expenses, keyed by how many months ago (0 = this month).
const EXTRAS: Record<number, Template[]> = {
  0: [
    [7, "Holiday gifts", "shopping", 120],
    [11, "Winter boots", "shopping", 95],
  ],
  1: [
    [14, "Weekend trip – hotel", "travel", 240],
    [15, "Weekend trip – train", "travel", 68],
    [22, "New headphones", "shopping", 129.99],
  ],
  2: [
    [14, "Doctor visit", "health", 80],
    [19, "Winter jacket", "shopping", 140],
    [25, "Car service", "transport", 110],
  ],
};

/** Expenses for this month (up to today) and the two months before it. */
export function generateSampleExpenses(today = new Date()): Expense[] {
  const todayKey = toDateKey(today);
  const out: Expense[] = [];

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
      const fixed = category === "housing" || description.includes("subscription") || description.includes("membership");
      const drift = fixed ? 1 : 1 + (((monthsAgo * 7 + i * 3) % 9) - 4) / 40;

      out.push({
        id: `sample-${y}-${m + 1}-${i}`,
        description,
        category,
        amount: Math.round(base * drift * 100) / 100,
        date: dateKey,
        createdAt: date.getTime() + i,
      });
    });
  }

  return out;
}
