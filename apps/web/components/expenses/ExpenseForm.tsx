"use client";

import { useRef } from "react";
import { ACCEPTED_MEDIA, CURRENCY, MAX_DESCRIPTION_LENGTH, MEDIA_LIMITS_TEXT, fromWebFile, isVideo, toDateKey, useExpenseForm } from "@budget/core";
import { categoryOptions } from "@/lib/options";
import { Button } from "@/components/ui/Button";
import { FormError, Label, SelectField, TextField } from "@/components/ui/Field";
import { PhotoIcon } from "@/components/ui/icons";

export default function ExpenseForm({ onAdded }: { onAdded: (date: string) => void }) {
  const form = useExpenseForm({ onAdded });
  const fileInput = useRef<HTMLInputElement>(null);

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
        id="description"
        label="What"
        placeholder="e.g. Lunch with friends"
        value={form.description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        onChange={(e) => form.setDescription(e.target.value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField
          id="amount"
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
          id="date"
          label="When"
          className="appearance-none"
          type="date"
          value={form.date}
          max={toDateKey(new Date())}
          onChange={(e) => form.setDate(e.target.value)}
        />
      </div>

      <SelectField
        id="category"
        label="Category"
        labelAction={
          <Button variant="link" onClick={() => void form.suggest()} disabled={form.suggesting} className="text-xs">
            {form.suggesting ? "Thinking…" : "✨ Suggest with AI"}
          </Button>
        }
        value={form.category}
        options={categoryOptions}
        onValueChange={form.setCategory}
      />

      <div>
        <Label>Pictures & videos (optional)</Label>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_MEDIA}
          multiple
          className="hidden"
          onChange={(e) => {
            form.addFiles(Array.from(e.target.files ?? []).map(fromWebFile));
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-600 transition hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-800"
        >
          <PhotoIcon />
          Attach receipt photo or video
        </button>
        <p className="mt-1 text-xs text-zinc-400">{MEDIA_LIMITS_TEXT}</p>
        {form.files.length > 0 && (
          <ul className="mt-2 space-y-1">
            {form.files.map((f, i) => (
              <li
                key={`${f.name}-${i}`}
                className="flex items-center justify-between gap-2 rounded-md bg-zinc-50 px-2 py-1 text-xs text-zinc-700"
              >
                <span className="truncate">
                  {isVideo(f.type) ? "🎬" : "🖼️"} {f.name}
                </span>
                <button
                  type="button"
                  onClick={() => form.removeFile(i)}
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

      <FormError>{form.error}</FormError>
      <Button type="submit" variant="primary" size="lg">
        Add expense
      </Button>
    </form>
  );
}
