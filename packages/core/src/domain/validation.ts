import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "./constants";
import { toDateKey } from "./dates";
import { formatBytes } from "./format";

/** What a form holds before it is validated: amounts are still text. */
export type EntryDraft = { description: string; amount: string; date: string };

export type ValidEntry = { description: string; amount: number; date: string };

/**
 * Validates an expense or income form. Returns the cleaned values, or an error message.
 * `emptyDescription` lets each form ask its own question ("What did you spend on?").
 */
export function validateEntry(
  draft: EntryDraft,
  emptyDescription: string,
  today: Date = new Date(),
): { ok: true; value: ValidEntry } | { ok: false; error: string } {
  const description = draft.description.trim();
  const amount = Number(draft.amount.replace(",", "."));
  if (!description) return { ok: false, error: emptyDescription };
  if (!draft.amount.trim() || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Enter an amount above zero." };
  }
  if (!draft.date) return { ok: false, error: "Pick a date." };
  if (draft.date > toDateKey(today)) return { ok: false, error: "The date can't be in the future." };
  // KWD has 3 decimal places (fils).
  return { ok: true, value: { description, amount: Math.round(amount * 1000) / 1000, date: draft.date } };
}

export function isVideo(mimeType: string): boolean {
  return mimeType.startsWith("video/");
}

/** Returns an error message if the file can't be attached, otherwise null. */
export function validateMediaFile(file: { name: string; type: string; size: number }): string | null {
  if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
    return `"${file.name}" is not a picture or video.`;
  }
  if (file.type.startsWith("image/") && file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}. Pictures can be up to 5 MB.`;
  }
  if (isVideo(file.type) && file.size > MAX_VIDEO_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}. Videos can be up to 20 MB.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  return null;
}

export function validateCredentials(
  mode: "signIn" | "signUp",
  email: string,
  password: string,
): string | null {
  if (!email.trim() || !password) return "Enter your email and password.";
  if (mode === "signUp" && password.length < 6) return "Use a password of at least 6 characters.";
  return null;
}
