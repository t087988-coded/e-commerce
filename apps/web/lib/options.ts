import { CATEGORIES, INCOME_SOURCES, type CategoryFilter, type CategoryId, type IncomeSourceId } from "@budget/core";
import type { Option } from "@/components/ui/Field";

export const categoryOptions: Option<CategoryId>[] = CATEGORIES.map((c) => ({ value: c.id, label: c.name }));
export const categoryFilterOptions: Option<CategoryFilter>[] = [
  { value: "all", label: "All categories" },
  ...categoryOptions,
];
export const incomeSourceOptions: Option<IncomeSourceId>[] = INCOME_SOURCES.map((s) => ({ value: s.id, label: s.name }));
