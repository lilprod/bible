/** Texte d'un livre (public/texte), et choix de versets qui se suivent. */
import { useEffect, useState } from "react";
import { catalog } from "../data";
import type { BookId, ChapterRef } from "../types";

/**
 * Numéro et texte. Le numéro est celui de la Segond : « 5:21 » en toutes lettres quand le verset appartient
 * à un autre chapitre que l'enregistrement (Lévitique 6, Job 39…).
 */
export type Verse = readonly [number: number | `${number}:${number}`, text: string];

/** Versets lus dans un enregistrement, dans l'ordre. Certains psaumes commencent au verset 2 : le titre manque à la source. */
export type Verses = readonly Verse[];

const books = new Map<BookId, Promise<readonly Verses[]>>();

function loadBook(book: BookId): Promise<readonly Verses[]> {
  let loading = books.get(book);
  if (!loading) {
    loading = fetch(`/texte/${book}.json`).then((response) => {
      if (!response.ok) throw new Error(`Texte du livre ${book} : ${response.status}`);
      return response.json() as Promise<readonly Verses[]>;
    });
    books.set(book, loading);
    // Un échec ne se garde pas : la prochaine ouverture réessaie.
    loading.catch(() => books.delete(book));
  }
  return loading;
}

export type TextState = Verses | "loading" | "error";

/** Ne charge rien tant que `wanted` est faux. */
export function useVerses({ book, chapter }: ChapterRef, wanted: boolean): { text: TextState; retry: () => void } {
  const [loaded, setLoaded] = useState<{ book: BookId; chapters: readonly Verses[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!wanted) return;
    let active = true;
    loadBook(book).then(
      (chapters) => active && setLoaded({ book, chapters }),
      () => active && setLoaded({ book, chapters: null }),
    );
    return () => {
      active = false;
    };
  }, [book, wanted, attempt]);
  const retry = () => {
    setLoaded(null);
    setAttempt((count) => count + 1);
  };
  if (loaded?.book !== book) return { text: "loading", retry };
  return { text: loaded.chapters?.[chapter - 1] ?? "error", retry };
}

/** Versets choisis : leurs places dans la liste, du premier au dernier compris. */
export interface VerseRange {
  readonly from: number;
  readonly to: number;
}

/** Toucher un voisin agrandit le choix, toucher un bout le réduit, toucher ailleurs recommence. */
export function pickVerse(range: VerseRange | null, verse: number): VerseRange | null {
  if (!range) return { from: verse, to: verse };
  const { from, to } = range;
  if (verse === from - 1) return { from: verse, to };
  if (verse === to + 1) return { from, to: verse };
  if (from === to && verse === from) return null;
  if (verse === from) return { from: from + 1, to };
  if (verse === to) return { from, to: to - 1 };
  return { from: verse, to: verse };
}

function place(ref: ChapterRef, verse: Verse | undefined) {
  const [before, after] = String(verse?.[0]).split(":");
  return after === undefined ? { chapter: ref.chapter, verse: before } : { chapter: Number(before), verse: after };
}

/** « Ruth 1:16 » ou « Ruth 1:16-17 ». */
export function passageLabel(ref: ChapterRef, verses: Verses, { from, to }: VerseRange): string {
  const first = place(ref, verses[from]);
  const last = place(ref, verses[to]);
  const end = first.chapter === last.chapter ? last.verse : `${last.chapter}:${last.verse}`;
  return `${catalog.book(ref.book)?.name ?? ""} ${first.chapter}:${first.verse}${to > from ? `-${end}` : ""}`;
}

export const passageText = (verses: Verses, { from, to }: VerseRange): string => verses
    .slice(from, to + 1)
    .map(([, text]) => text)
    .join(" ");
