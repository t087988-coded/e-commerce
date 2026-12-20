import { mediaApi } from "../api/repository";
import { errorMessage } from "../api/client";
import { MEDIA_TOTAL_BYTES } from "../domain/constants";
import { formatBytes } from "../domain/format";
import type { Attachment, MediaFile, PendingUpload } from "../domain/types";
import { validateMediaFile } from "../domain/validation";
import { newId, safeFileName } from "../utils/id";
import { purgeFiles } from "./actions";
import { refreshMediaUsage } from "./session";
import { getState, reportError, setState } from "./state";

/** Wraps a browser File so it can be uploaded with uploadAttachments(). */
export function fromWebFile(file: File): MediaFile {
  return { name: file.name, type: file.type, size: file.size, read: async () => file };
}

/**
 * Splits picked files into ones that fit the per-file limits and the bucket's 50 MB total
 * (taking them in order while they still fit), and messages for the rest.
 */
export function planUploads(files: MediaFile[], usedBytes: number): { fitting: MediaFile[]; problems: string[] } {
  const problems: string[] = [];
  const fitting: MediaFile[] = [];
  let free = MEDIA_TOTAL_BYTES - usedBytes;
  for (const file of files) {
    const problem = validateMediaFile(file);
    if (problem) {
      problems.push(problem);
    } else if (file.size <= free) {
      fitting.push(file);
      free -= file.size;
    } else {
      problems.push(
        `Not enough storage for "${file.name}" (${formatBytes(file.size)}): ${formatBytes(Math.max(free, 0))} left of 50 MB.`,
      );
    }
  }
  return { fitting, problems };
}

/** Uploads pictures/videos to the media bucket and links them to an expense. */
export async function uploadAttachments(expenseId: string, files: MediaFile[]): Promise<void> {
  const userId = getState().userId;
  if (!userId || files.length === 0) return;

  const used = (await refreshMediaUsage()) ?? getState().mediaUsedBytes ?? 0;
  const { fitting, problems } = planUploads(files, used);
  if (problems.length > 0) reportError(problems.join(" "));

  await Promise.all(fitting.map((file) => uploadOne(userId, expenseId, file)));
  void refreshMediaUsage();
}

async function uploadOne(userId: string, expenseId: string, file: MediaFile) {
  const id = newId();
  const pending: PendingUpload = { tempId: id, expenseId, fileName: file.name, mimeType: file.type };
  setState((s) => ({ uploads: [...s.uploads, pending] }));
  const done = () => setState((s) => ({ uploads: s.uploads.filter((u) => u.tempId !== id) }));

  const path = `${userId}/${expenseId}/${id}-${safeFileName(file.name)}`;
  try {
    await mediaApi.upload(path, await file.read(), file.type);
  } catch (err) {
    done();
    return reportError(`Could not upload "${file.name}": ${errorMessage(err)}`);
  }

  const attachment: Attachment = {
    id,
    expenseId,
    path,
    fileName: file.name.slice(0, 255),
    mimeType: file.type,
    size: file.size,
    createdAt: Date.now(),
  };
  try {
    await mediaApi.insertRecords([attachment], `Could not save "${file.name}"`);
    setState((s) => ({ attachments: [...s.attachments, attachment] }));
  } catch (err) {
    await mediaApi.removeFiles([path]).catch(() => undefined);
    reportError(err);
  } finally {
    done();
  }
}

export async function deleteAttachment(attachment: Attachment): Promise<void> {
  setState((s) => ({ attachments: s.attachments.filter((a) => a.id !== attachment.id) }));
  try {
    await mediaApi.deleteRecord(attachment.id);
  } catch (err) {
    setState((s) => ({ attachments: [...s.attachments, attachment] }));
    return reportError(err);
  }
  await purgeFiles([attachment.path]);
}

/* Signed URLs: the bucket is private, so files are shown through short-lived links. */

const SIGNED_URL_SECONDS = 60 * 60;
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

/** Returns a map of path → temporary URL, reusing links that are still valid for 5+ minutes. */
export async function getSignedUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const result: Record<string, string> = {};
  const missing: string[] = [];
  for (const p of paths) {
    const hit = signedUrlCache.get(p);
    if (hit && hit.expiresAt - now > 5 * 60 * 1000) result[p] = hit.url;
    else missing.push(p);
  }
  if (missing.length === 0) return result;
  try {
    for (const { path, url } of await mediaApi.signedUrls(missing, SIGNED_URL_SECONDS)) {
      signedUrlCache.set(path, { url, expiresAt: now + SIGNED_URL_SECONDS * 1000 });
      result[path] = url;
    }
  } catch (err) {
    reportError(err);
  }
  return result;
}
