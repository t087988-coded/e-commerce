/* Form state + validation + submit for every form, shared by the web and mobile UIs. */

import { useCallback, useState } from "react";
import { suggestCategory } from "../api/repository";
import { errorMessage } from "../api/client";
import type { CategoryId, IncomeSourceId } from "../domain/constants";
import { toDateKey } from "../domain/dates";
import type { MediaFile } from "../domain/types";
import { validateCredentials, validateEntry, validateMediaFile } from "../domain/validation";
import { addExpense, addIncome, setMonthlyBudget, signIn, signUp } from "../store/actions";
import { uploadAttachments } from "../store/media";

type Options = {
  /** Called right after a valid submit with the entry's date (to jump to its month). */
  onAdded?: (date: string) => void;
};

function useEntryFields() {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [error, setError] = useState<string | null>(null);
  const reset = () => {
    setDescription("");
    setAmount("");
    setError(null);
  };
  return { description, setDescription, amount, setAmount, date, setDate, error, setError, reset };
}

export function useExpenseForm({ onAdded }: Options = {}) {
  const fields = useEntryFields();
  const [category, setCategory] = useState<CategoryId>("food");
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [suggesting, setSuggesting] = useState(false);

  /** Adds picked files, keeping the valid ones and explaining the rest. */
  const addFiles = (picked: MediaFile[]) => {
    const problems = picked.map(validateMediaFile).filter(Boolean);
    fields.setError(problems.length > 0 ? problems.join(" ") : null);
    setFiles((prev) => [...prev, ...picked.filter((f) => !validateMediaFile(f))]);
  };

  const removeFile = useCallback((index: number) => setFiles((prev) => prev.filter((_, i) => i !== index)), []);

  async function suggest() {
    if (!fields.description.trim()) return fields.setError("Type what you spent on first.");
    setSuggesting(true);
    fields.setError(null);
    try {
      setCategory(await suggestCategory(fields.description.trim()));
    } catch (err) {
      fields.setError(errorMessage(err));
    } finally {
      setSuggesting(false);
    }
  }

  /** Resolves to true when the form was valid (saving continues in the background). */
  async function submit(): Promise<boolean> {
    const result = validateEntry(fields, "What did you spend on?");
    if (!result.ok) {
      fields.setError(result.error);
      return false;
    }
    const toUpload = files;
    fields.reset();
    setFiles([]);
    onAdded?.(result.value.date);

    const saved = await addExpense({ ...result.value, category });
    if (saved && toUpload.length > 0) await uploadAttachments(saved.id, toUpload);
    return true;
  }

  return { ...fields, category, setCategory, files, addFiles, removeFile, suggesting, suggest, submit };
}

export function useIncomeForm({ onAdded }: Options = {}) {
  const fields = useEntryFields();
  const [source, setSource] = useState<IncomeSourceId>("salary");

  async function submit(): Promise<boolean> {
    const result = validateEntry(fields, "Where did the money come from?");
    if (!result.ok) {
      fields.setError(result.error);
      return false;
    }
    fields.reset();
    onAdded?.(result.value.date);
    await addIncome({ ...result.value, source });
    return true;
  }

  return { ...fields, source, setSource, submit };
}

export type AuthMode = "signIn" | "signUp";

export function useAuthForm() {
  const [mode, setModeState] = useState<AuthMode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const setMode = (m: AuthMode) => {
    setModeState(m);
    setError(null);
  };

  async function submit() {
    setError(null);
    setNotice(null);
    const problem = validateCredentials(mode, email, password);
    if (problem) return setError(problem);

    setBusy(true);
    const trimmed = email.trim();
    if (mode === "signIn") {
      const err = await signIn(trimmed, password);
      if (err) setError(err);
    } else {
      const { error: err, needsConfirmation } = await signUp(trimmed, password);
      if (err) setError(err);
      else if (needsConfirmation) {
        setNotice(`We sent a confirmation link to ${trimmed}. Open it, then sign in here.`);
        setModeState("signIn");
        setPassword("");
      }
    }
    setBusy(false);
  }

  return { mode, setMode, email, setEmail, password, setPassword, busy, error, notice, submit };
}

/** Inline editor for the monthly budget card. */
export function useBudgetEditor(budget: number | null) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  return {
    editing,
    draft,
    setDraft,
    start() {
      setDraft(budget ? String(budget) : "");
      setEditing(true);
    },
    cancel() {
      setEditing(false);
    },
    save() {
      const v = Number(draft.replace(",", "."));
      void setMonthlyBudget(Number.isFinite(v) && v > 0 ? v : null);
      setEditing(false);
    },
    remove() {
      void setMonthlyBudget(null);
      setEditing(false);
    },
  };
}
