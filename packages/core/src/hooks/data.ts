import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "../api/repository";
import { errorMessage } from "../api/client";
import type { AdminExpense, AdminUser, Role } from "../domain/types";
import { getSignedUrls } from "../store/media";
import { getState, setState, useAppSelector } from "../store/state";

/** Temporary URLs for files in the private media bucket. */
export function useSignedUrls(paths: string[]): Record<string, string> {
  const key = paths.join("|");
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!key) return;
    let alive = true;
    void getSignedUrls(key.split("|")).then((u) => {
      if (alive) setUrls((prev) => ({ ...prev, ...u }));
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return urls;
}

/** One expense's pictures/videos (oldest first) and the ones still uploading. */
export function useExpenseMedia(expenseId: string) {
  const all = useAppSelector((s) => s.attachments);
  const allUploads = useAppSelector((s) => s.uploads);
  const mediaUsedBytes = useAppSelector((s) => s.mediaUsedBytes);
  const attachments = useMemo(
    () => all.filter((a) => a.expenseId === expenseId).sort((a, b) => a.createdAt - b.createdAt),
    [all, expenseId],
  );
  const uploads = useMemo(() => allUploads.filter((u) => u.expenseId === expenseId), [allUploads, expenseId]);
  const urls = useSignedUrls(attachments.map((a) => a.path));
  return { attachments, uploads, urls, mediaUsedBytes };
}

/** The admin panel: every account, role changes, and each account's latest expenses. */
export function useAdminUsers() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Record<string, AdminExpense[] | string>>({});

  const refresh = useCallback(async () => {
    try {
      setUsers(await adminApi.listUsers());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    // Fetch on open; state is set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function changeRole(user: AdminUser, role: Role) {
    setSavingId(user.id);
    setError(null);
    try {
      await adminApi.setRole(user.id, role);
      if (user.id === getState().userId) setState({ role });
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  }

  async function toggle(user: AdminUser) {
    if (openId === user.id) return setOpenId(null);
    setOpenId(user.id);
    if (expenses[user.id]) return;
    let result: AdminExpense[] | string;
    try {
      result = await adminApi.userExpenses(user.id);
    } catch (err) {
      result = errorMessage(err);
    }
    setExpenses((prev) => ({ ...prev, [user.id]: result }));
  }

  const adminCount = users?.filter((u) => u.role === "admin").length ?? 0;

  return { users, error, savingId, openId, expenses, adminCount, refresh, changeRole, toggle };
}
