import type { Book, ChapterDownload, ChapterKey, ChapterRef, DownloadFailure } from "../types";

/** État affiché d'un livre, résumé de ses chapitres. */
export interface BookOffline {
  readonly status: "online" | "partial" | "queued" | "downloading" | "ready" | "failed";
  readonly failure: DownloadFailure | null;
  readonly readyChapters: number;
  readonly totalChapters: number;
  /** Octets déjà reçus, chapitre en cours compris. */
  readonly receivedBytes: number;
  readonly totalBytes: number;
}

type Downloads = ReadonlyMap<ChapterKey, ChapterDownload>;

export function downloadOf(downloads: Downloads, ref: ChapterRef): ChapterDownload | undefined {
  return downloads.get(`${ref.book}/${ref.chapter}`);
}

/** Priorité : en cours, en attente, échec, prêt, incomplet, en ligne seulement. */
export function summarizeBook(book: Book, downloads: Downloads): BookOffline {
  let ready = 0;
  let received = 0;
  let total = 0;
  let downloading = false;
  let queued = false;
  let failure: DownloadFailure | null = null;
  book.sizes.forEach((size, index) => {
    total += size;
    const state = downloadOf(downloads, { book: book.id, chapter: index + 1 });
    if (state === undefined) return;
    if (state.status === "ready") {
      ready += 1;
      received += size;
    } else if (state.status === "downloading") {
      downloading = true;
      received += state.receivedBytes;
    } else if (state.status === "queued") {
      queued = true;
    } else {
      failure ??= state.reason;
    }
  });
  const status = downloading
    ? "downloading"
    : queued
      ? "queued"
      : failure !== null
        ? "failed"
        : ready === book.sizes.length
          ? "ready"
          : ready > 0
            ? "partial"
            : "online";
  return { status, failure, readyChapters: ready, totalChapters: book.sizes.length, receivedBytes: received, totalBytes: total };
}
