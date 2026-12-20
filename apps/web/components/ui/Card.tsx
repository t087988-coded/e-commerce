import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5", className)}>
      {children}
    </section>
  );
}

/** A card with a small heading. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h3 className="mb-4 text-sm font-semibold text-zinc-900">{title}</h3>
      {children}
    </Card>
  );
}

export type Tone = "good" | "bad" | "neutral";

const toneText: Record<Tone, string> = {
  good: "text-emerald-700",
  bad: "text-red-600",
  neutral: "text-zinc-900",
};

/** A headline number with a label and a small footnote. */
export function StatCard({
  label,
  value,
  tone = "neutral",
  action,
  children,
}: {
  label: string;
  value: string;
  tone?: Tone;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-[11px] font-medium uppercase tracking-wide text-zinc-500 sm:text-xs">{label}</p>
        {action}
      </div>
      <p
        className={cn(
          "mt-2 truncate text-base font-bold tabular-nums tracking-tight sm:text-2xl sm:tracking-normal",
          toneText[tone],
        )}
      >
        {value}
      </p>
      <div className="mt-2 text-xs">{children}</div>
    </div>
  );
}
