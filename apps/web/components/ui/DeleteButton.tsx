import { TrashIcon } from "./icons";

/** Trash button that appears on row hover on larger screens, always on phones. */
export function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Delete ${label}`}
      className="-mr-1 shrink-0 rounded-md p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
    >
      <TrashIcon />
    </button>
  );
}
