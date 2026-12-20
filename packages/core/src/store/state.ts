/*
 * One small store for the whole app, shared by web and mobile.
 * Components read it with useAppState()/useAppSelector(); only the action modules write to it.
 */

import { useSyncExternalStore } from "react";
import type { Attachment, Expense, Income, PendingUpload, Role } from "../domain/types";
import { errorMessage } from "../api/client";

export type AppState = {
  /** "loading" until Supabase has told us whether someone is signed in. */
  auth: "loading" | "signedOut" | "signedIn";
  userId: string | null;
  email: string | null;
  /** "admin" or "customer"; null until loaded. */
  role: Role | null;
  /** Whether the signed-in user's data has been fetched. */
  data: "idle" | "loading" | "ready";
  expenses: Expense[];
  incomes: Income[];
  /** Monthly spending limit; null when not set */
  monthlyBudget: number | null;
  attachments: Attachment[];
  uploads: PendingUpload[];
  /** Bytes stored in the media bucket (all users); null until known. */
  mediaUsedBytes: number | null;
  /** Last error, shown to the user until dismissed. */
  error: string | null;
};

export const SIGNED_OUT: AppState = {
  auth: "signedOut",
  userId: null,
  email: null,
  role: null,
  data: "idle",
  expenses: [],
  incomes: [],
  monthlyBudget: null,
  attachments: [],
  uploads: [],
  mediaUsedBytes: null,
  error: null,
};

/** What the server renders, and what the app shows before the session is known. */
export const INITIAL_STATE: AppState = { ...SIGNED_OUT, auth: "loading" };

let state: AppState = INITIAL_STATE;
const listeners = new Set<() => void>();
let onFirstSubscribe: (() => void) | null = null;

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  listeners.forEach((l) => l());
}

/** Shows an error banner. Accepts an ApiError, any Error, or a plain message. */
export function reportError(err: unknown): void {
  setState({ error: typeof err === "string" ? err : errorMessage(err) });
}

export function dismissError(): void {
  setState({ error: null });
}

/** Registers what to do the first time any component subscribes (start listening to auth). */
export function setOnFirstSubscribe(fn: () => void): void {
  onFirstSubscribe = fn;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (onFirstSubscribe) {
    const start = onFirstSubscribe;
    onFirstSubscribe = null;
    start();
  }
  return () => {
    listeners.delete(callback);
  };
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, () => INITIAL_STATE);
}

/**
 * Subscribes to one slice of the state. The selector must return a value that is already
 * in the state (or a primitive) so React can compare it; derive anything else with useMemo.
 */
export function useAppSelector<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(INITIAL_STATE),
  );
}

/** For tests only. */
export function resetStateForTests(next: AppState = INITIAL_STATE): void {
  state = next;
  listeners.clear();
}
