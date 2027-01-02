/** Versets surlignés, gardés sur cet appareil avec leur texte : la liste s'affiche sans charger les livres. */
import { catalog } from "../data";
import type { ChapterRef } from "../types";
import { createPersisted } from "./persisted";
import { createValue } from "./store";
import { passageLabel, passageText, type Verse, type VerseRange, type Verses } from "./verses";

export interface Highlight {
  readonly ref: ChapterRef;
  /** Place du verset dans le chapitre, pour réunir ceux qui se suivent. */
  readonly place: number;
  readonly verse: Verse;
}

const TEXT_MAX = 1000;
const isVerse = (data: unknown): data is Verse[0] => (typeof data === "number" && Number.isInteger(data) && data > 0) || (typeof data === "string" && /^\d+:\d+$/.test(data));
const idOf = (ref: ChapterRef, place: number) => `${catalog.toKey(ref)}/${place}`;

export function parseHighlights(data: unknown): readonly Highlight[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return data.flatMap((item: unknown): Highlight[] => {
    const { ref, place, verse } = (item ?? {}) as Record<string, unknown>;
    const { book, chapter } = (ref ?? {}) as Record<string, unknown>;
    if (typeof book !== "number" || typeof chapter !== "number" || !catalog.isValid({ book, chapter })) return [];
    if (typeof place !== "number" || !Number.isInteger(place) || place < 0 || !Array.isArray(verse)) return [];
    const [number, text] = verse as unknown[];
    if (!isVerse(number) || typeof text !== "string" || text === "") return [];
    const id = idOf({ book, chapter }, place);
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ ref: { book, chapter }, place, verse: [number, text.slice(0, TEXT_MAX)] }];
  });
}

/** Du plus récent au plus ancien. */
export const highlights = createPersisted("bible-audio-versets-surlignes", parseHighlights);

/** Places surlignées dans ce chapitre. */
export function highlightedIn(all: readonly Highlight[], ref: ChapterRef): ReadonlySet<number> {
  return new Set(all.filter((item) => item.ref.book === ref.book && item.ref.chapter === ref.chapter).map(({ place }) => place));
}

export function highlight(ref: ChapterRef, verses: Verses, { from, to }: VerseRange, on: boolean): void {
  highlights.update((all) => {
    const others = all.filter((item) => item.ref.book !== ref.book || item.ref.chapter !== ref.chapter || item.place < from || item.place > to);
    if (!on) return others;
    const added = verses.slice(from, to + 1).map((verse, index) => ({ ref: { book: ref.book, chapter: ref.chapter }, place: from + index, verse }));
    return [...added, ...others];
  });
}

export interface HighlightedPassage {
  readonly id: string;
  readonly ref: ChapterRef;
  readonly range: VerseRange;
  readonly label: string;
  readonly text: string;
}

/** Les versets qui se suivent font un seul passage, à la place du plus récent. */
export function highlightedPassages(all: readonly Highlight[]): readonly HighlightedPassage[] {
  const byId = new Map(all.map((item) => [idOf(item.ref, item.place), item]));
  const done = new Set<string>();
  return all.flatMap(({ ref, place }) => {
    if (done.has(idOf(ref, place))) return [];
    let from = place;
    let to = place;
    while (byId.has(idOf(ref, from - 1))) from -= 1;
    while (byId.has(idOf(ref, to + 1))) to += 1;
    const verses: Verse[] = [];
    for (let at = from; at <= to; at += 1) {
      const id = idOf(ref, at);
      done.add(id);
      const item = byId.get(id);
      if (item) verses.push(item.verse);
    }
    const shown = { from: 0, to: verses.length - 1 };
    return [{ id: idOf(ref, from), ref, range: { from, to }, label: passageLabel(ref, verses, shown), text: passageText(verses, shown) }];
  });
}

/** Passage à montrer dans le texte agrandi, demandé depuis un autre écran. */
export const wantedPassage = createValue<{ readonly ref: ChapterRef; readonly range: VerseRange } | null>(null);
