"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ACCEPTED_MEDIA,
  deleteAttachment,
  formatBytes as formatSize,
  formatMoney,
  getSignedUrls,
  isVideo,
  MEDIA_LIMITS_TEXT,
  MEDIA_TOTAL_BYTES,
  uploadAttachments,
  useAppState,
  type Attachment,
  type Expense,
} from "@/lib/budget";

/** Temporary URLs for files in the private media bucket. */
export function useSignedUrls(paths: string[]) {
  const key = paths.join("|");
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!key) return;
    let alive = true;
    getSignedUrls(key.split("|")).then((u) => {
      if (alive) setUrls((prev) => ({ ...prev, ...u }));
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return urls;
}

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type Props = { expense: Expense; onClose: () => void };

export default function MediaGallery({ expense, onClose }: Props) {
  const app = useAppState();
  const attachments = app.attachments
    .filter((a) => a.expenseId === expense.id)
    .sort((a, b) => a.createdAt - b.createdAt);
  const uploads = app.uploads.filter((u) => u.expenseId === expense.id);
  const urls = useSignedUrls(attachments.map((a) => a.path));
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close the viewer (or the whole gallery) with Escape.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (viewing) setViewing(null);
      else onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewing, onClose]);

  function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length > 0) void uploadAttachments(expense.id, files);
  }

  function handleDelete(a: Attachment) {
    if (window.confirm(`Delete "${a.fileName}"? This cannot be undone.`)) {
      if (viewing?.id === a.id) setViewing(null);
      void deleteAttachment(a);
    }
  }

  const viewingUrl = viewing ? urls[viewing.path] : undefined;

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id="media-title" className="truncate text-base font-semibold text-zinc-900">
              {expense.description}
            </h2>
            <p className="text-sm text-zinc-500">
              {formatMoney(expense.amount)} · Pictures & videos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden>
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          {viewing ? (
            <div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="mb-3 text-sm font-medium text-emerald-700 hover:underline"
              >
                ← All files
              </button>
              <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-zinc-950">
                {!viewingUrl ? (
                  <Spinner className="h-8 w-8 text-white" />
                ) : isVideo(viewing.mimeType) ? (
                  <video src={viewingUrl} controls autoPlay playsInline className="max-h-[60vh] w-full" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- signed URLs from a private bucket
                  <img src={viewingUrl} alt={viewing.fileName} className="max-h-[60vh] w-full object-contain" />
                )}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-zinc-600">
                  {viewing.fileName} · {formatSize(viewing.size)}
                </span>
                <div className="flex shrink-0 gap-3">
                  {viewingUrl && (
                    <a href={viewingUrl} target="_blank" rel="noreferrer" className="text-zinc-600 hover:underline">
                      Open original
                    </a>
                  )}
                  <button type="button" onClick={() => handleDelete(viewing)} className="text-red-600 hover:underline">
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ) : attachments.length === 0 && uploads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 py-12 text-center">
              <p className="text-sm font-medium text-zinc-700">No pictures or videos yet</p>
              <p className="mt-1 text-sm text-zinc-500">Add a receipt photo or a video of what you bought.</p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {attachments.map((a) => {
                const url = urls[a.path];
                return (
                  <li key={a.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => setViewing(a)}
                      className="relative block aspect-square w-full overflow-hidden rounded-xl bg-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      aria-label={`View ${a.fileName}`}
                    >
                      {!url ? (
                        <span className="flex h-full items-center justify-center text-zinc-400">
                          <Spinner />
                        </span>
                      ) : isVideo(a.mimeType) ? (
                        <>
                          <video
                            src={`${url}#t=0.1`}
                            preload="metadata"
                            muted
                            playsInline
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white">
                              <svg viewBox="0 0 20 20" fill="currentColor" className="ml-0.5 h-5 w-5" aria-hidden>
                                <path d="M6.3 2.84A1.5 1.5 0 0 0 4 4.11v11.78a1.5 1.5 0 0 0 2.3 1.27l9.34-5.89a1.5 1.5 0 0 0 0-2.54L6.3 2.84Z" />
                              </svg>
                            </span>
                          </span>
                        </>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element -- signed URLs from a private bucket
                        <img src={url} alt={a.fileName} loading="lazy" className="h-full w-full object-cover" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(a)}
                      aria-label={`Delete ${a.fileName}`}
                      className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white opacity-100 transition hover:bg-red-600 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
                        <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                      </svg>
                    </button>
                    <p className="mt-1 truncate text-xs text-zinc-500" title={a.fileName}>
                      {a.fileName}
                    </p>
                  </li>
                );
              })}
              {uploads.map((u) => (
                <li key={u.tempId}>
                  <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50 text-emerald-700">
                    <Spinner />
                    <span className="text-xs font-medium">Uploading…</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-zinc-500" title={u.fileName}>
                    {u.fileName}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-zinc-200 px-5 py-3">
          <div className="min-w-0 text-xs text-zinc-500">
            <p>{MEDIA_LIMITS_TEXT}. Only you can see them.</p>
            {app.mediaUsedBytes !== null && <StorageMeter used={app.mediaUsedBytes} />}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_MEDIA}
            multiple
            onChange={handleFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            + Add files
          </button>
        </footer>
      </div>
    </div>
  );
}

function StorageMeter({ used }: { used: number }) {
  const pct = Math.min((used / MEDIA_TOTAL_BYTES) * 100, 100);
  const color = pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="h-1.5 w-28 shrink-0 rounded-full bg-zinc-200" aria-hidden>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular-nums">
        {formatSize(used)} of 50 MB used{pct >= 100 ? " — storage full" : ""}
      </span>
    </div>
  );
}
