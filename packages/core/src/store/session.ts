import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "../api/client";
import { fetchUserData, mediaApi } from "../api/repository";
import { getState, reportError, setOnFirstSubscribe, setState, SIGNED_OUT } from "./state";

/** Fetches everything the signed-in user owns and puts it in the store. */
export async function loadUserData(userId: string): Promise<void> {
  setState({ data: "loading" });
  try {
    const data = await fetchUserData(userId);
    // Ignore results if the user signed out or switched accounts meanwhile.
    if (getState().userId !== userId) return;
    setState({ ...data, data: "ready" });
    void refreshMediaUsage();
  } catch (err) {
    setState({ data: "ready" });
    reportError(err);
  }
}

/** Reloads the signed-in user's data (pull to refresh, after bulk changes). */
export async function reloadUserData(): Promise<void> {
  const { userId } = getState();
  if (userId) await loadUserData(userId);
}

/** Asks Supabase how full the media bucket is (one number, all users combined). */
export async function refreshMediaUsage(): Promise<number | null> {
  try {
    const used = await mediaApi.usedBytes();
    setState({ mediaUsedBytes: used });
    return used;
  } catch {
    return null;
  }
}

function onSession(session: Session | null) {
  const user = session?.user ?? null;
  if (!user) {
    setState(SIGNED_OUT);
    return;
  }
  if (getState().userId === user.id) {
    setState({ auth: "signedIn", email: user.email ?? null });
    return;
  }
  setState({ ...SIGNED_OUT, auth: "signedIn", userId: user.id, email: user.email ?? null });
  // Run outside the auth callback: Supabase calls made inside it can deadlock.
  setTimeout(() => void loadUserData(user.id), 0);
}

/** Starts following Supabase auth. Runs once, when the first component reads the store. */
setOnFirstSubscribe(() => {
  getSupabase().auth.onAuthStateChange((_event, session) => onSession(session));
});
