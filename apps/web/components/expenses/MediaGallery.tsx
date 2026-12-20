"use client";

import { useRef, useState } from "react";
import {
  ACCEPTED_MEDIA,
  MEDIA_LIMITS_TEXT,
  MEDIA_TOTAL_BYTES,
  deleteAttachment,
  formatBytes,
  formatMoney,
  fromWebFile,
  isVideo,
  uploadAttachments,
  useExpenseMedia,
  type Attachment,
  type Expense,
} from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ProgressBar, Spinner } from "@/components/ui/feedback";
import { CloseIcon, PlayIcon } from "@/components/ui/icons";

export default function MediaGallery({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const { attachments, uploads, urls, mediaUsedBytes } = useExpenseMedia(expense.id);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDelete(a: Attachment) {
    if (!window.confirm(`Delete "${a.fileName}"? This cannot be undone.`)) return;
    if (viewing?.id === a.id) setViewing(null);
    void deleteAttachment(a);
  }

  const footer = (
    <>
      <div className="min-w-0 text-xs text-zinc-500">
        <p>{MEDIA_LIMITS_TEXT}. Only you can see them.</p>
        {mediaUsedBytes !== null && <StorageMeter used={mediaUsedBytes} />}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_MEDIA}
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []).map(fromWebFile);
          e.target.value = "";
          void uploadAttachments(expense.id, files);
        }}
      />
      <Button variant="primary" size="md" onClick={() => inputRef.current?.click()} className="shrink-0">
        + Add files
      </Button>
    </>
  );

  return (
    <Modal
      title={expense.description}
      subtitle={`${formatMoney(expense.amount)} · Pictures & videos`}
      onClose={onClose}
      onEscape={viewing ? () => setViewing(null) : undefined}
      footer={footer}
    >
      {viewing ? (
        <Viewer attachment={viewing} url={urls[viewing.path]} onBack={() => setViewing(null)} onDelete={handleDelete} />
      ) : attachments.length === 0 && uploads.length === 0 ? (
        <EmptyState title="No pictures or videos yet" hint="Add a receipt photo or a video of what you bought." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {attachments.map((a) => (
            <li key={a.id} className="group relative">
              <button
                type="button"
                onClick={() => setViewing(a)}
                className="relative block aspect-square w-full overflow-hidden rounded-xl bg-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                aria-label={`View ${a.fileName}`}
              >
                <Thumbnail attachment={a} url={urls[a.path]} />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(a)}
                aria-label={`Delete ${a.fileName}`}
                className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white transition hover:bg-red-600 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <CloseIcon />
              </button>
              <p className="mt-1 truncate text-xs text-zinc-500" title={a.fileName}>
                {a.fileName}
              </p>
            </li>
          ))}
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
    </Modal>
  );
}

function Thumbnail({ attachment: a, url }: { attachment: Attachment; url?: string }) {
  if (!url) {
    return (
      <span className="flex h-full items-center justify-center text-zinc-400">
        <Spinner />
      </span>
    );
  }
  if (!isVideo(a.mimeType)) {
    // eslint-disable-next-line @next/next/no-img-element -- signed URLs from a private bucket
    return <img src={url} alt={a.fileName} loading="lazy" className="h-full w-full object-cover" />;
  }
  return (
    <>
      <video src={`${url}#t=0.1`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white">
          <PlayIcon className="ml-0.5 h-5 w-5" />
        </span>
      </span>
    </>
  );
}

function Viewer({
  attachment,
  url,
  onBack,
  onDelete,
}: {
  attachment: Attachment;
  url?: string;
  onBack: () => void;
  onDelete: (a: Attachment) => void;
}) {
  return (
    <div>
      <Button variant="link" onClick={onBack} className="mb-3 text-sm">
        ← All files
      </Button>
      <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-zinc-950">
        {!url ? (
          <Spinner className="h-8 w-8 text-white" />
        ) : isVideo(attachment.mimeType) ? (
          <video src={url} controls autoPlay playsInline className="max-h-[60vh] w-full" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- signed URLs from a private bucket
          <img src={url} alt={attachment.fileName} className="max-h-[60vh] w-full object-contain" />
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-zinc-600">
          {attachment.fileName} · {formatBytes(attachment.size)}
        </span>
        <div className="flex shrink-0 gap-3">
          {url && (
            <a href={url} target="_blank" rel="noreferrer" className="text-zinc-600 hover:underline">
              Open original
            </a>
          )}
          <Button variant="danger-link" onClick={() => onDelete(attachment)}>
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}

function StorageMeter({ used }: { used: number }) {
  const pct = (used / MEDIA_TOTAL_BYTES) * 100;
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <ProgressBar pct={pct} level={pct >= 100 ? "over" : pct >= 80 ? "warning" : "ok"} className="w-28 shrink-0 bg-zinc-200" />
      <span className="tabular-nums">
        {formatBytes(used)} of 50 MB used{pct >= 100 ? " — storage full" : ""}
      </span>
    </div>
  );
}
