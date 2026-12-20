"use client";

import { Fragment } from "react";
import {
  formatBytes,
  formatMoney,
  formatShortDate,
  formatTimestamp,
  getCategory,
  plural,
  useAdminUsers,
  type AdminExpense,
  type AdminUser,
  type Role,
} from "@budget/core";
import { Card } from "@/components/ui/Card";
import { Badge, ColorDot } from "@/components/ui/feedback";

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={role === "admin" ? "violet" : "zinc"}>{role === "admin" ? "Admin" : "Customer"}</Badge>;
}

export default function AdminPanel({ currentUserId }: { currentUserId: string | null }) {
  const admin = useAdminUsers();
  const { users } = admin;

  function changeRole(user: AdminUser, role: Role) {
    if (user.id === currentUserId && role === "customer") {
      if (!window.confirm("Remove your own admin access? You will lose this panel.")) return;
    }
    void admin.changeRole(user, role);
  }

  const roleSelect = (u: AdminUser) => (
    <select
      aria-label={`Role for ${u.email}`}
      value={u.role}
      disabled={admin.savingId === u.id}
      onChange={(e) => changeRole(u, e.target.value as Role)}
      className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-base text-zinc-800 disabled:opacity-50 sm:text-sm"
    >
      <option value="customer">Customer</option>
      <option value="admin">Admin</option>
    </select>
  );

  return (
    <Card className="mt-6 sm:mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Admin · Users</h2>
          <p className="text-sm text-zinc-500">
            Every account, its role and its spending. Admins see this panel; customers only see their own tracker.
          </p>
        </div>
        {users && (
          <p className="text-sm text-zinc-500">
            {plural(users.length, "account")} · {plural(admin.adminCount, "admin")}
          </p>
        )}
      </div>

      {admin.error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {admin.error}
        </p>
      )}

      {!users ? (
        <p className="mt-6 text-sm text-zinc-500">Loading accounts…</p>
      ) : (
        <>
          {/* Phones: one card per account */}
          <ul className="mt-4 space-y-3 sm:hidden">
            {users.map((u) => (
              <li key={u.id} className="rounded-xl border border-zinc-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-all text-sm font-medium text-zinc-900">{u.email}</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Joined {formatTimestamp(u.createdAt)}
                      {u.id === currentUserId && " · you"}
                    </p>
                  </div>
                  <RoleBadge role={u.role} />
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <Stat label="Expenses" value={String(u.expenseCount)} />
                  <Stat label="Spent" value={formatMoney(u.totalSpent)} />
                  <Stat label="Media" value={u.mediaBytes > 0 ? formatBytes(u.mediaBytes) : "—"} />
                </dl>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void admin.toggle(u)}
                    aria-expanded={admin.openId === u.id}
                    className="text-sm font-medium text-emerald-700"
                  >
                    {admin.openId === u.id ? "Hide expenses" : "View expenses"}
                  </button>
                  {roleSelect(u)}
                </div>
                {admin.openId === u.id && (
                  <div className="mt-3 rounded-lg bg-zinc-50 p-3">
                    <ExpenseDetails list={admin.expenses[u.id]} />
                  </div>
                )}
              </li>
            ))}
          </ul>

          {/* Tablets and computers: table */}
          <div className="mt-4 hidden overflow-x-auto sm:block">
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
                {users.map((u) => (
                  <Fragment key={u.id}>
                    <tr className="align-middle">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => void admin.toggle(u)}
                          className="text-left font-medium text-zinc-900 hover:text-emerald-700"
                          aria-expanded={admin.openId === u.id}
                        >
                          {admin.openId === u.id ? "▾" : "▸"} {u.email}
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
                      <td className="py-3 pr-4 text-zinc-500">{formatTimestamp(u.createdAt)}</td>
                      <td className="py-3">{roleSelect(u)}</td>
                    </tr>
                    {admin.openId === u.id && (
                      <tr>
                        <td colSpan={7} className="bg-zinc-50 px-4 py-3">
                          <ExpenseDetails list={admin.expenses[u.id]} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zinc-50 px-1 py-2">
      <dt className="text-[11px] text-zinc-500">{label}</dt>
      <dd className="truncate text-sm font-semibold tabular-nums text-zinc-900">{value}</dd>
    </div>
  );
}

function ExpenseDetails({ list }: { list: AdminExpense[] | string | undefined }) {
  if (!list) return <p className="text-sm text-zinc-500">Loading expenses…</p>;
  if (typeof list === "string") return <p className="text-sm text-red-700">{list}</p>;
  if (list.length === 0) return <p className="text-sm text-zinc-500">No expenses yet.</p>;
  return (
    <>
      <p className="mb-2 text-xs text-zinc-500">Latest {list.length} expenses (read-only)</p>
      <ul className="divide-y divide-zinc-200">
        {list.map((e) => {
          const cat = getCategory(e.category);
          return (
            <li key={e.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <ColorDot color={cat.color} className="h-2 w-2" />
                <span className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
                  <span className="truncate text-zinc-800">{e.description}</span>
                  <span className="truncate text-xs text-zinc-400 sm:shrink-0">
                    {cat.name} · {formatShortDate(e.date)}
                  </span>
                </span>
              </span>
              <span className="shrink-0 tabular-nums text-zinc-900">{formatMoney(e.amount)}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
