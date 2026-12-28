import { catalog } from "../../data";
import type { Book, ChapterDownload, ChapterKey, ChapterRef, PlayerSnapshot } from "../../types";

export const JEAN = 43;
export const PSAUMES = 19;

export function bookOf(id: number): Book {
  const book = catalog.book(id);
  if (!book) throw new Error(`Livre ${id} introuvable`);
  return book;
}

export const FAVORITES: readonly ChapterRef[] = [
  { book: PSAUMES, chapter: 23 },
  { book: 46, chapter: 13 },
  { book: 40, chapter: 5 },
];

type Entry = [ChapterKey, ChapterDownload];

function chapters(book: number, make: (chapter: number) => ChapterDownload | undefined): Entry[] {
  return catalog.chaptersOf(book).flatMap((ref): Entry[] => {
    const state = make(ref.chapter);
    return state ? [[catalog.toKey(ref), state]] : [];
  });
}
const ready = (book: number) => chapters(book, () => ({ status: "ready" }));

/** Quelques livres prêts, comme après deux semaines d'usage. */
export const SOME_READY: ReadonlyMap<ChapterKey, ChapterDownload> = new Map([
  ...ready(8),
  ...ready(41),
  ...ready(JEAN),
  ...chapters(1, (n) => (n <= 12 ? { status: "ready" } : undefined)),
]);

export const IN_PROGRESS: ReadonlyMap<ChapterKey, ChapterDownload> = new Map([
  ...ready(8),
  ...ready(41),
  ...chapters(JEAN, (n) =>
    n <= 12
      ? { status: "ready" }
      : n === 13
        ? { status: "downloading", receivedBytes: 640_000 }
        : n === 14
          ? { status: "failed", reason: "server" }
          : { status: "queued" },
  ),
  ...chapters(PSAUMES, () => ({ status: "queued" })),
  ...chapters(45, (n) => (n < 9 ? { status: "ready" } : { status: "failed", reason: "server" })),
]);

export const FULL: ReadonlyMap<ChapterKey, ChapterDownload> = new Map([
  ...[1, 2, 5, 8, 19, 23, 40, 41, 42, JEAN].flatMap(ready),
  ...chapters(24, (n) => (n <= 31 ? { status: "ready" } : n === 32 ? { status: "failed", reason: "storage-full" } : { status: "queued" })),
]);

export function snapshotFor(ref: ChapterRef, change: Partial<PlayerSnapshot> = {}): PlayerSnapshot {
  // 24 kbit/s : débit de l'enregistrement de Jean, d'où une durée vraisemblable.
  const duration = Math.round((catalog.sizeOf(ref) * 8) / 24_000);
  return {
    current: ref,
    status: "paused",
    error: null,
    positionSeconds: 0,
    durationSeconds: duration,
    rate: 1,
    autoAdvance: true,
    sleepAt: null,
    ...change,
  };
}
