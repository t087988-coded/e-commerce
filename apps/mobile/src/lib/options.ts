import { CATEGORIES, INCOME_SOURCES, type CategoryFilter, type CategoryId, type IncomeSourceId } from "@budget/core";
import type { ChipOption } from "@/components/ui/Field";

export const categoryOptions: ChipOption<CategoryId>[] = CATEGORIES.map((c) => ({ value: c.id, label: c.name, color: c.color }));
export const categoryFilterOptions: ChipOption<CategoryFilter>[] = [{ value: "all", label: "All" }, ...categoryOptions];
export const incomeSourceOptions: ChipOption<IncomeSourceId>[] = INCOME_SOURCES.map((s) => ({
  value: s.id,
  label: s.name,
  color: s.color,
}));
