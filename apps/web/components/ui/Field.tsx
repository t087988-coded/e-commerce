import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Base look for inputs and selects; text-base on phones stops iOS zooming in. */
export const controlClass =
  "w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 sm:text-sm";

export function Label({ htmlFor, children, action }: { htmlFor?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-1 flex items-center justify-between">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-zinc-600">
        {children}
      </label>
      {action}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; labelAction?: ReactNode };

export function TextField({ label, labelAction, id, className, ...rest }: InputProps) {
  return (
    <div className="min-w-0">
      {label && (
        <Label htmlFor={id} action={labelAction}>
          {label}
        </Label>
      )}
      <input id={id} className={cn(controlClass, className)} {...rest} />
    </div>
  );
}

export type Option<T extends string> = { value: T; label: string };

type SelectProps<T extends string> = Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
  label?: string;
  labelAction?: ReactNode;
  value: T;
  options: readonly Option<T>[];
  onValueChange: (value: T) => void;
};

export function SelectField<T extends string>({
  label,
  labelAction,
  id,
  value,
  options,
  onValueChange,
  className,
  ...rest
}: SelectProps<T>) {
  return (
    <div className="min-w-0">
      {label && (
        <Label htmlFor={id} action={labelAction}>
          {label}
        </Label>
      )}
      <select
        id={id}
        value={value}
        onChange={(e) => onValueChange(e.target.value as T)}
        className={cn(controlClass, className)}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-red-600">
      {children}
    </p>
  );
}
