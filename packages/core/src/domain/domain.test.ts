import assert from "node:assert/strict";
import { test } from "node:test";
import { shiftMonth, toDateKey } from "./dates";
import { budgetStatus, filterExpenses, groupByDay, summarizeMonth } from "./selectors";
import type { Expense, Income } from "./types";
import { validateEntry, validateMediaFile } from "./validation";
import { planUploads } from "../store/media";

const e = (id: string, date: string, amount: number, category: Expense["category"] = "food"): Expense => ({
  id,
  description: `Item ${id}`,
  amount,
  category,
  date,
  createdAt: Number(id),
});
const inc = (date: string, amount: number): Income => ({
  id: date,
  description: "Salary",
  amount,
  source: "salary",
  date,
  createdAt: 0,
});

test("shiftMonth crosses year boundaries", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
});

test("summarizeMonth totals, compares and averages", () => {
  const today = new Date(2026, 11, 10); // 10 Dec 2026
  const s = summarizeMonth(
    [e("1", "2026-12-01", 30), e("2", "2026-12-05", 20, "transport"), e("3", "2026-11-03", 25)],
    [inc("2026-12-01", 100)],
    "2026-12",
    today,
  );
  assert.equal(s.spent, 50);
  assert.equal(s.income, 100);
  assert.equal(s.leftOver, 50);
  assert.equal(s.savedPct, 50);
  assert.equal(s.changePct, 100);
  assert.equal(s.dailyAverage, 5);
  assert.deepEqual(
    s.categoryTotals.map((c) => [c.category.id, c.total]),
    [
      ["food", 30],
      ["transport", 20],
    ],
  );
});

test("filterExpenses sorts newest first and groupByDay groups them", () => {
  const list = filterExpenses([e("1", "2026-12-01", 1), e("2", "2026-12-02", 2), e("3", "2026-12-02", 3)], "all", "");
  assert.deepEqual(list.map((x) => x.id), ["3", "2", "1"]);
  const groups = groupByDay(list);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].total, 5);
  assert.deepEqual(filterExpenses(list, "all", "item 2").map((x) => x.id), ["2"]);
});

test("budgetStatus levels", () => {
  assert.equal(budgetStatus(100, 50).level, "ok");
  assert.equal(budgetStatus(100, 85).level, "warning");
  const over = budgetStatus(100, 120);
  assert.equal(over.level, "over");
  assert.equal(over.barPct, 100);
});

test("validateEntry", () => {
  const today = new Date(2026, 11, 10);
  const ok = validateEntry({ description: " Lunch ", amount: "1,2345", date: "2026-12-10" }, "What?", today);
  assert.deepEqual(ok, { ok: true, value: { description: "Lunch", amount: 1.235, date: "2026-12-10" } });
  assert.equal(validateEntry({ description: "", amount: "1", date: "2026-12-10" }, "What?", today).ok, false);
  const future = validateEntry({ description: "x", amount: "1", date: toDateKey(new Date(2026, 11, 11)) }, "?", today);
  assert.deepEqual(future, { ok: false, error: "The date can't be in the future." });
});

test("media limits", () => {
  assert.match(validateMediaFile({ name: "a.pdf", type: "application/pdf", size: 10 }) ?? "", /not a picture/);
  assert.equal(validateMediaFile({ name: "a.jpg", type: "image/jpeg", size: 1000 }), null);
  const file = (size: number) => ({ name: "v.mp4", type: "video/mp4", size, read: async () => new ArrayBuffer(0) });
  const MB = 1024 * 1024;
  const plan = planUploads([file(10 * MB), file(10 * MB)], 35 * MB);
  assert.equal(plan.fitting.length, 1);
  assert.equal(plan.problems.length, 1);
});
