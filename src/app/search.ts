import type { Story, Theme } from "../data";
import type { Book, ChapterRef } from "../types";

/** Sans accents ni majuscules, un espace entre nombre et lettres : « 1Jn » et « 1 jn » se valent. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/(\d)(?=\p{L})|(\p{L})(?=\d)/gu, "$1$2 ")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
}

/** « jean » trouve Jean et 1 Jean ; « cantique des cantiques » trouve Cantique. */
function matches(name: string, text: string): boolean {
  return name.startsWith(text) || name.replace(/^\d /, "").startsWith(text) || text.startsWith(`${name} `);
}

export interface SearchResult {
  readonly books: readonly Book[];
  /** Chapitres désignés par « jean 3 », s'ils existent. */
  readonly chapters: readonly ChapterRef[];
}

/** `null` : rien à chercher. */
export function searchBooks(books: readonly Book[], query: string): SearchResult | null {
  const text = normalize(query);
  if (text === "") return null;
  const find = (name: string) => books.filter((book) => matches(normalize(book.name), name));
  const [, name, number] = /^(.*\p{L}) (\d+)$/u.exec(text) ?? [];
  if (name === undefined) return { books: find(text), chapters: [] };
  const found = find(name);
  const chapter = Number(number);
  return {
    books: found,
    chapters: found.filter((book) => chapter >= 1 && chapter <= book.sizes.length).map((book) => ({ book: book.id, chapter })),
  };
}

/** Récits dont un mot du titre commence par le texte cherché : « noé », « samaritain ». Deux lettres au moins. */
export function searchStories(stories: readonly Story[], query: string): readonly Story[] {
  const text = normalize(query);
  if (text.length < 2) return [];
  return stories.filter(({ title }) => ` ${normalize(title)}`.includes(` ${text}`));
}

/** Thèmes de versets, cherchés comme les récits : « inquietude » trouve Inquiétude. */
export function searchThemes(themes: readonly Theme[], query: string): readonly Theme[] {
  const text = normalize(query);
  return text.length < 2 ? [] : themes.filter(({ name }) => normalize(name).startsWith(text));
}
