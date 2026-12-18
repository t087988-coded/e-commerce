"use client";

import { useState, type FormEvent } from "react";
import { addIncome, CURRENCY, INCOME_SOURCES, toDateKey, type IncomeSourceId } from "@/lib/budget";

type Props = {
  onAdded: (date: string) => void;
};

export default function IncomeForm({ onAdded }: Props) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState<IncomeSourceId>("salary");
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = Number(amount);
    if (!description.trim()) return setError("Where did the money come from?");
    if (!Number.isFinite(value) || value <= 0) return setError("Enter an amount above zero.");
    if (!date) return setError("Pick a date.");
    if (date > toDateKey(new Date())) return setError("The date can't be in the future.");

    setDescription("");
    setAmount("");
    setError(null);
    onAdded(date);
    await addIncome({ description: description.trim(), amount: Math.round(value * 1000) / 1000, source, date });
  }

  const inputClass =
    "w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 sm:text-sm";

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div>
        <label htmlFor="income-description" className="mb-1 block text-xs font-medium text-zinc-600">
          From
        </label>
        <input
          id="income-description"
          className={inputClass}
          placeholder="e.g. Salary, rent from flat, stock sale"
          value={description}
          maxLength={80}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div>
          <label htmlFor="income-amount" className="mb-1 block text-xs font-medium text-zinc-600">
            How much ({CURRENCY})
          </label>
          <input
            id="income-amount"
            className={`${inputClass} tabular-nums`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="0.000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="income-date" className="mb-1 block text-xs font-medium text-zinc-600">
            When
          </label>
          <input
            id="income-date"
            className={`${inputClass} appearance-none`}
            type="date"
            value={date}
            max={toDateKey(new Date())}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label htmlFor="income-source" className="mb-1 block text-xs font-medium text-zinc-600">
          Type
        </label>
        <select
          id="income-source"
          className={inputClass}
          value={source}
          onChange={(e) => setSource(e.target.value as IncomeSourceId)}
        >
          {INCOME_SOURCES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
      >
        Add income
      </button>
    </form>
  );
}
