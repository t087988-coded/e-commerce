"use client";

import { signOut, type Role } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { RoleBadge } from "@/components/admin/AdminPanel";

type View = "tracker" | "admin" | "consultations";

type Props = {
  email: string | null;
  role: Role | null;
  view: View;
  onViewChange: (view: View) => void;
};

export default function TrackerHeader({ email, role, view, onViewChange }: Props) {
  const toggle = (target: View) => onViewChange(view === target ? "tracker" : target);
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Budget Tracker</h1>
        <p className="mt-1 text-sm text-zinc-500 sm:text-base">Where your money goes: what you spent, how much, on what.</p>
      </div>
      <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
        <div className="flex w-full flex-wrap items-center gap-2 text-sm sm:w-auto sm:justify-end sm:gap-3">
          <span className="min-w-0 max-w-full truncate text-zinc-600 sm:max-w-56" title={email ?? undefined}>
            {email}
          </span>
          {role && <RoleBadge role={role} />}
          <Button variant="accent" size="sm" onClick={() => toggle("consultations")}>
            {view === "consultations" ? "Back to my tracker" : "Book a money coach"}
          </Button>
          {role === "admin" && (
            <button
              type="button"
              onClick={() => toggle("admin")}
              className="whitespace-nowrap rounded-lg border border-violet-300 bg-violet-50 px-3 py-1 font-medium text-violet-800 hover:bg-violet-100"
            >
              {view === "admin" ? "Back to my tracker" : "Admin panel"}
            </button>
          )}
          <Button size="sm" onClick={() => void signOut()} className="ml-auto sm:ml-0">
            Sign out
          </Button>
        </div>
        <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600">
          Amounts in Kuwaiti dinar (KWD)
        </span>
      </div>
    </header>
  );
}
