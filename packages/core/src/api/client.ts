import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Each app creates its own Supabase client (the web keeps the session in localStorage,
 * mobile in AsyncStorage) and hands it to the shared code once at startup.
 */
export type BackendConfig = {
  /** The client, or a function that creates it on first use (keeps it out of server rendering). */
  client: SupabaseClient | (() => SupabaseClient);
  /** Where the sign-up confirmation email links back to. */
  emailRedirectTo?: string | (() => string | undefined);
};

let config: BackendConfig | null = null;
let resolved: SupabaseClient | null = null;

export function configureBackend(next: BackendConfig): void {
  config = next;
  resolved = null;
}

export function isBackendConfigured(): boolean {
  return config !== null;
}

export function getSupabase(): SupabaseClient {
  if (!config) {
    throw new Error("Supabase is not configured. Call configureBackend() when the app starts.");
  }
  resolved ??= typeof config.client === "function" ? config.client() : config.client;
  return resolved;
}

export function getEmailRedirectTo(): string | undefined {
  const to = config?.emailRedirectTo;
  return typeof to === "function" ? to() : to;
}

/** Thrown by the repository; the message is safe to show to the user. */
export class ApiError extends Error {
  constructor(context: string, cause?: { message?: string } | null) {
    super(cause?.message ? `${context}: ${cause.message}` : context);
    this.name = "ApiError";
  }
}

export function errorMessage(err: unknown, fallback = "Something went wrong"): string {
  return err instanceof Error ? err.message : fallback;
}
