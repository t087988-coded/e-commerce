"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  ACCEPTED_MEDIA,
  addExpense,
  CATEGORIES,
  CURRENCY,
  MEDIA_LIMITS_TEXT,
  suggestCategory,
  toDateKey,
  uploadAttachments,
  validateMediaFile,
  type CategoryId,
} from "@/lib/budget";

type Props = {
  onAdded: (date: string) => void;
};

export default function ExpenseForm({ onAdded }: Props) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryId>("food");
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const problems = picked.map(validateMediaFile).filter(Boolean);
    setError(problems.length > 0 ? problems.join(" ") : null);
    setFiles((prev) => [...prev, ...picked.filter((f) => !validateMediaFile(f))]);
  }

  async function handleSuggest() {
    if (!description.trim()) return setError("Type what you spent on first.");
    setSuggesting(true);
    setError(null);
    const result = await suggestCategory(description.trim());
    setSuggesting(false);
    if ("category" in result) setCategory(result.category);
    else setError(result.error);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = Number(amount);
    if (!description.trim()) return setError("What did you spend on?");
    if (!Number.isFinite(value) || value <= 0) return setError("Enter an amount above zero.");
    if (!date) return setError("Pick a date.");
    if (date > toDateKey(new Date())) return setError("The date can't be in the future.");

    const toUpload = files;
    setDescription("");
    setAmount("");
    setFiles([]);
    setError(null);
    onAdded(date);

    const saved = await addExpense({
      description: description.trim(),
      amount: Math.round(value * 1000) / 1000,
      category,
      date,
    });
    if (saved && toUpload.length > 0) await uploadAttachments(saved.id, toUpload);
  }

  const inputClass =
    "w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none sm:text-sm transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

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

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div>
          <label htmlFor="amount" className="mb-1 block text-xs font-medium text-zinc-600">
            How much ({CURRENCY})
          </label>
          <input
            id="amount"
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
          <label htmlFor="date" className="mb-1 block text-xs font-medium text-zinc-600">
            When
          </label>
          <input
            id="date"
            className={`${inputClass} appearance-none`}
            type="date"
            value={date}
            max={toDateKey(new Date())}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label htmlFor="category" className="block text-xs font-medium text-zinc-600">
            Category
          </label>
          <button
            type="button"
            onClick={handleSuggest}
            disabled={suggesting}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-900 disabled:text-zinc-400"
          >
            {suggesting ? "Thinking…" : "✨ Suggest with AI"}
          </button>
        </div>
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

      <div>
        <span className="mb-1 block text-xs font-medium text-zinc-600">Pictures & videos (optional)</span>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_MEDIA}
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-600 transition hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-800"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
            <path
              fillRule="evenodd"
              d="M1 5.25A2.25 2.25 0 0 1 3.25 3h13.5A2.25 2.25 0 0 1 19 5.25v9.5A2.25 2.25 0 0 1 16.75 17H3.25A2.25 2.25 0 0 1 1 14.75v-9.5Zm1.5 5.81v3.69c0 .414.336.75.75.75h13.5a.75.75 0 0 0 .75-.75v-2.69l-2.22-2.219a.75.75 0 0 0-1.06 0l-1.91 1.909.47.47a.75.75 0 1 1-1.06 1.06L6.53 8.091a.75.75 0 0 0-1.06 0l-2.97 2.97ZM12 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"
              clipRule="evenodd"
            />
          </svg>
          Attach receipt photo or video
        </button>
        <p className="mt-1 text-xs text-zinc-400">{MEDIA_LIMITS_TEXT}</p>
        {files.length > 0 && (
          <ul className="mt-2 space-y-1">
            {files.map((f, i) => (
              <li
                key={`${f.name}-${i}`}
                className="flex items-center justify-between gap-2 rounded-md bg-zinc-50 px-2 py-1 text-xs text-zinc-700"
              >
                <span className="truncate">
                  {f.type.startsWith("video/") ? "🎬" : "🖼️"} {f.name}
                </span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                  aria-label={`Remove ${f.name}`}
                  className="shrink-0 text-zinc-400 hover:text-red-600"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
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
