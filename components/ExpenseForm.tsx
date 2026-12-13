"use client";

import { useState, type FormEvent } from "react";
import { addExpense, CATEGORIES, toDateKey, type CategoryId } from "@/lib/budget";

type Props = {
  currency: string;
  onAdded: (date: string) => void;
};

export default function ExpenseForm({ currency, onAdded }: Props) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryId>("food");
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = Number(amount);
    if (!description.trim()) return setError("What did you spend on?");
    if (!Number.isFinite(value) || value <= 0) return setError("Enter an amount above zero.");
    if (!date) return setError("Pick a date.");
    if (date > toDateKey(new Date())) return setError("The date can't be in the future.");

    addExpense({
      description: description.trim(),
      amount: Math.round(value * 1000) / 1000,
      category,
      date,
    });
    setDescription("");
    setAmount("");
    setError(null);
    onAdded(date);
  }

  const inputClass =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div>
        <label htmlFor="description" className="mb-1 block text-xs font-medium text-zinc-600">
          What
        </label>
        <input
          id="description"
          className={inputClass}
          placeholder="e.g. Lunch with friends"
          value={description}
          maxLength={80}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="amount" className="mb-1 block text-xs font-medium text-zinc-600">
            How much ({currency})
          </label>
          <input
            id="amount"
            className={`${inputClass} tabular-nums`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="date" className="mb-1 block text-xs font-medium text-zinc-600">
            When
          </label>
          <input
            id="date"
            className={inputClass}
            type="date"
            value={date}
            max={toDateKey(new Date())}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label htmlFor="category" className="mb-1 block text-xs font-medium text-zinc-600">
          Category
        </label>
        <select
          id="category"
          className={inputClass}
          value={category}
          onChange={(e) => setCategory(e.target.value as CategoryId)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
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
        Add expense
      </button>
    </form>
  );
}
