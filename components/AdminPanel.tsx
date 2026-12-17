"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import {
  adminListUsers,
  adminSetRole,
  adminUserExpenses,
  formatBytes,
  formatMoney,
  getCategory,
  parseDateKey,
  type AdminExpense,
  type AdminUser,
  type Role,
} from "@/lib/budget";

const dateFormatter = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
        role === "admin" ? "bg-violet-100 text-violet-800" : "bg-zinc-100 text-zinc-700"
      }`}
    >
      {role === "admin" ? "Admin" : "Customer"}
    </span>
  );
}

export default function AdminPanel({ currentUserId }: { currentUserId: string | null }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Record<string, AdminExpense[] | string>>({});

  const refresh = useCallback(async () => {
    const result = await adminListUsers();
    if (typeof result === "string") setError(result);
    else setUsers(result);
  }, []);

  useEffect(() => {
    // Fetch on open; setState happens after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function changeRole(user: AdminUser, role: Role) {
    if (user.id === currentUserId && role === "customer") {
      if (!window.confirm("Remove your own admin access? You will lose this panel.")) return;
    }
    setSavingId(user.id);
    setError(null);
    const err = await adminSetRole(user.id, role);
    setSavingId(null);
    if (err) setError(err);
    else await refresh();
  }

  async function toggle(user: AdminUser) {
    if (openId === user.id) return setOpenId(null);
    setOpenId(user.id);
    if (!expenses[user.id]) {
      const result = await adminUserExpenses(user.id);
      setExpenses((prev) => ({ ...prev, [user.id]: result }));
    }
  }

  const admins = users?.filter((u) => u.role === "admin").length ?? 0;

  return (
    <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Admin · Users</h2>
          <p className="text-sm text-zinc-500">
            Every account, its role and its spending. Admins see this panel; customers only see their own tracker.
          </p>
        </div>
        {users && (
          <p className="text-sm text-zinc-500">
            {users.length} {users.length === 1 ? "account" : "accounts"} · {admins}{" "}
            {admins === 1 ? "admin" : "admins"}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {!users ? (
        <p className="mt-6 text-sm text-zinc-500">Loading accounts…</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Account</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 pr-4 text-right font-medium">Expenses</th>
                <th className="py-2 pr-4 text-right font-medium">Total spent</th>
                <th className="py-2 pr-4 text-right font-medium">Media</th>
                <th className="py-2 pr-4 font-medium">Joined</th>
                <th className="py-2 font-medium">Change role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {users.map((u) => {
                const list = expenses[u.id];
                return (
                  <Fragment key={u.id}>
                    <tr className="align-middle">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => toggle(u)}
                          className="text-left font-medium text-zinc-900 hover:text-emerald-700"
                          aria-expanded={openId === u.id}
                        >
                          {openId === u.id ? "▾" : "▸"} {u.email}
                        </button>
                        {u.id === currentUserId && <span className="ml-2 text-xs text-zinc-400">(you)</span>}
                      </td>
                      <td className="py-3 pr-4">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums">{u.expenseCount}</td>
                      <td className="py-3 pr-4 text-right tabular-nums">{formatMoney(u.totalSpent)}</td>
                      <td className="py-3 pr-4 text-right tabular-nums text-zinc-500">
                        {u.mediaBytes > 0 ? formatBytes(u.mediaBytes) : "—"}
                      </td>
                      <td className="py-3 pr-4 text-zinc-500">{dateFormatter.format(u.createdAt)}</td>
                      <td className="py-3">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={savingId === u.id}
                          onChange={(e) => changeRole(u, e.target.value as Role)}
                          className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-800 disabled:opacity-50"
                        >
                          <option value="customer">Customer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                    {openId === u.id && (
                      <tr>
                        <td colSpan={7} className="bg-zinc-50 px-4 py-3">
                          {!list ? (
                            <p className="text-sm text-zinc-500">Loading expenses…</p>
                          ) : typeof list === "string" ? (
                            <p className="text-sm text-red-700">{list}</p>
                          ) : list.length === 0 ? (
                            <p className="text-sm text-zinc-500">No expenses yet.</p>
                          ) : (
                            <>
                              <p className="mb-2 text-xs text-zinc-500">
                                Latest {list.length} expenses (read-only)
                              </p>
                              <ul className="divide-y divide-zinc-200">
                                {list.map((e) => (
                                  <li key={e.id} className="flex items-center justify-between gap-4 py-1.5 text-sm">
                                    <span className="flex min-w-0 items-center gap-2">
                                      <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{ background: getCategory(e.category).color }}
                                      />
                                      <span className="truncate text-zinc-800">{e.description}</span>
                                      <span className="shrink-0 text-xs text-zinc-400">
                                        {getCategory(e.category).name} · {dateFormatter.format(parseDateKey(e.date))}
                                      </span>
                                    </span>
                                    <span className="shrink-0 tabular-nums text-zinc-900">{formatMoney(e.amount)}</span>
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
