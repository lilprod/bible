import { navigation, playChapter } from "../app/services";
import { bookCover, catalog, chapterCover, storyAt } from "../data";
import type { Book, ChapterRef } from "../types";
import { formatDuration, plural, type CardItem } from "../ui";

export const openBook = (book: Book) => navigation.go({ screen: "book", book: book.id });

export const secondsOfBook = (book: Book): number => book.durations.reduce((a, b) => a + b, 0);

export function bookCard(book: Book, detail = plural(book.sizes.length, "chapitre")): CardItem {
  return { key: String(book.id), cover: bookCover(book.id), title: book.name, detail, onSelect: () => openBook(book) };
}

/** `playChapter` reste directement dans le geste, pour que Safari accepte le son. */
export function chapterCard(ref: ChapterRef, title?: string): CardItem {
  const label = catalog.label(ref);
  const time = formatDuration(catalog.durationOf(ref));
  return {
    key: catalog.toKey(ref),
    cover: chapterCover(ref),
    title: title ?? label,
    detail: title === undefined ? time : `${label}, ${time}`,
    plays: true,
    onSelect: () => playChapter(ref),
  };
}

export const storyCard = (ref: ChapterRef): CardItem => chapterCard(ref, storyAt(ref)?.title);
