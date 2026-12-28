/** Ce que l'utilisateur garde en plus des chapitres favoris : livres et instants précis. */
import { catalog } from "../data";
import type { BookId, ChapterRef } from "../types";
import { createPersisted } from "./persisted";

export const NOTE_MAX = 200;

export interface Bookmark {
  readonly id: string;
  readonly ref: ChapterRef;
  readonly seconds: number;
  readonly note: string;
}

const isObject = (data: unknown): data is Record<string, unknown> => typeof data === "object" && data !== null;

export function parseBooks(data: unknown): readonly BookId[] {
  if (!Array.isArray(data)) return [];
  const ids = data.filter((id): id is BookId => typeof id === "number" && catalog.book(id) !== undefined);
  return [...new Set(ids)];
}

export function parseBookmarks(data: unknown): readonly Bookmark[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return data.flatMap((item: unknown): Bookmark[] => {
    if (!isObject(item) || !isObject(item.ref)) return [];
    const { id, ref, seconds, note } = item;
    const { book, chapter } = ref as Record<string, unknown>;
    if (typeof id !== "string" || seen.has(id) || typeof book !== "number" || typeof chapter !== "number") return [];
    if (typeof seconds !== "number" || !(seconds >= 0) || !catalog.isValid({ book, chapter })) return [];
    if (seconds > catalog.durationOf({ book, chapter }) + 1) return [];
    seen.add(id);
    return [{ id, ref: { book, chapter }, seconds, note: typeof note === "string" ? note.slice(0, NOTE_MAX) : "" }];
  });
}

export const favoriteBooks = createPersisted("bible-audio-livres-favoris", parseBooks);
/** Du plus récent au plus ancien. */
export const bookmarks = createPersisted("bible-audio-marque-pages", parseBookmarks);

export function toggleFavoriteBook(id: BookId): void {
  const add = !favoriteBooks.get().includes(id);
  favoriteBooks.update((ids) => (add ? [...ids.filter((other) => other !== id), id] : ids.filter((other) => other !== id)));
}

let count = 0;

export function addBookmark(ref: ChapterRef, seconds: number): Bookmark {
  count += 1;
  const bookmark = {
    id: `${Date.now().toString(36)}-${count}-${Math.random().toString(36).slice(2, 6)}`,
    ref: { book: ref.book, chapter: ref.chapter },
    seconds: Math.max(0, Math.floor(seconds)),
    note: "",
  };
  bookmarks.update((all) => [bookmark, ...all]);
  return bookmark;
}

export function noteBookmark(id: string, note: string): void {
  bookmarks.update((all) => all.map((item) => (item.id === id ? { ...item, note: note.trim().slice(0, NOTE_MAX) } : item)));
}

export function removeBookmark(id: string): void {
  bookmarks.update((all) => all.filter((item) => item.id !== id));
}
