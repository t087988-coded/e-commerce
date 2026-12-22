import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Two or more tabs that switch what is shown below them. */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("grid rounded-lg bg-zinc-100 p-1 text-sm font-medium", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md py-1.5 transition",
            value === o.value ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const bannerTones = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
} as const;

/** A full-width message strip with an optional action on the right. */
export function Banner({
  tone,
  children,
  action,
  className,
}: {
  tone: keyof typeof bannerTones;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center",
        bannerTones[tone],
        className,
      )}
    >
      <span>{children}</span>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Bottom-centre toast with one action, e.g. "Undo". */
export function Toast({ message, actionLabel, onAction }: { message: string; actionLabel: string; onAction: () => void }) {
  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-10 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg"
    >
      <span className="min-w-0 max-w-60 truncate">{message}</span>
      <button type="button" onClick={onAction} className="font-semibold text-emerald-400 hover:text-emerald-300">
        {actionLabel}
      </button>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 py-12 text-center">
      <p className="text-sm font-medium text-zinc-700">{title}</p>
      {hint && <p className="mt-1 text-sm text-zinc-500">{hint}</p>}
    </div>
  );
}

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={cn("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const levelColor = { ok: "#10b981", warning: "#f59e0b", over: "#ef4444" } as const;

/** A thin bar; pass `color` or a budget-style `level`. */
export function ProgressBar({
  pct,
  color,
  level,
  className,
}: {
  pct: number;
  color?: string;
  level?: keyof typeof levelColor;
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full rounded-full bg-zinc-100", className)} aria-hidden>
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(Math.max(pct, 0), 100)}%`, backgroundColor: color ?? levelColor[level ?? "ok"] }}
      />
    </div>
  );
}

export function ColorDot({ color, className = "h-2.5 w-2.5" }: { color: string; className?: string }) {
  return <span className={cn("shrink-0 rounded-full", className)} style={{ backgroundColor: color }} aria-hidden />;
}

export type BadgeTone = "violet" | "zinc" | "emerald" | "amber" | "red";

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  const tones: Record<BadgeTone, string> = {
    violet: "bg-violet-100 text-violet-800",
    zinc: "bg-zinc-100 text-zinc-700",
    emerald: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-700",
  };
  return <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}
