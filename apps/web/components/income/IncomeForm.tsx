"use client";

import { CURRENCY, MAX_DESCRIPTION_LENGTH, toDateKey, useIncomeForm } from "@budget/core";
import { incomeSourceOptions } from "@/lib/options";
import { Button } from "@/components/ui/Button";
import { FormError, SelectField, TextField } from "@/components/ui/Field";

export default function IncomeForm({ onAdded }: { onAdded: (date: string) => void }) {
  const form = useIncomeForm({ onAdded });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.submit();
      }}
      className="space-y-3"
      noValidate
    >
      <TextField
        id="income-description"
        label="From"
        placeholder="e.g. Salary, rent from flat, stock sale"
        value={form.description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        onChange={(e) => form.setDescription(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          id="income-amount"
          label={`How much (${CURRENCY})`}
          className="tabular-nums"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          placeholder="0.000"
          value={form.amount}
          onChange={(e) => form.setAmount(e.target.value)}
        />
        <TextField
          id="income-date"
          label="When"
          className="appearance-none"
          type="date"
          value={form.date}
          max={toDateKey(new Date())}
          onChange={(e) => form.setDate(e.target.value)}
        />
      </div>
      <SelectField
        id="income-source"
        label="Type"
        value={form.source}
        options={incomeSourceOptions}
        onValueChange={form.setSource}
      />
      <FormError>{form.error}</FormError>
      <Button type="submit" variant="primary" size="lg">
        Add income
      </Button>
    </form>
  );
}
