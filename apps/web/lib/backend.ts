import { createClient } from "@supabase/supabase-js";
import { configureBackend } from "@budget/core";

/**
 * Connects the shared core to Supabase. The client is created on first use, in the
 * browser only, so server prerendering never touches it. Imported once by BudgetTracker.
 */
configureBackend({
  client: () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      throw new Error(
        "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to apps/web/.env.local.",
      );
    }
    return createClient(url, key);
  },
  emailRedirectTo: () => (typeof window === "undefined" ? undefined : window.location.origin),
});
