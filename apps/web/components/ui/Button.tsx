import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "accent" | "ghost" | "link" | "danger-link";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "rounded-lg bg-emerald-600 font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2",
  secondary:
    "rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white",
  accent: "rounded-lg border border-emerald-300 bg-emerald-50 font-medium text-emerald-800 hover:bg-emerald-100",
  ghost: "rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700",
  link: "font-medium text-emerald-700 hover:underline disabled:text-zinc-400 disabled:no-underline",
  "danger-link": "text-red-600 hover:underline",
};

const sizes: Record<Size, string> = {
  sm: "px-3 py-1 text-sm",
  md: "px-3 py-1.5 text-sm",
  lg: "w-full px-4 py-2.5 text-sm",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size };

/** The one button used everywhere. Link-style variants ignore `size`. */
export function Button({ variant = "secondary", size = "md", className, type = "button", ...rest }: Props) {
  const isLink = variant === "link" || variant === "danger-link" || variant === "ghost";
  return (
    <button
      type={type}
      className={cn("whitespace-nowrap transition", variants[variant], !isLink && sizes[size], className)}
      {...rest}
    />
  );
}
