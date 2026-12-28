import type { Book, BookId, Catalog, ChapterKey, ChapterRef, Testament } from "../types/catalog";
import durationsJson from "./durations.json";
import sizesJson from "./sizes.json";

/** Tailles mesurées par scripts/measure-sizes.mjs : clé = numéro du livre. */
const SIZES: Readonly<Record<string, readonly number[]>> = sizesJson;

/** Durées en secondes, calculées depuis les en-têtes des MP3 : même forme que SIZES. */
const DURATIONS: Readonly<Record<string, readonly number[]>> = durationsJson;

/** Nom et section de chaque livre, dans l'ordre (position + 1 = numéro du livre). Source : legacy/books.js. */
const TABLE: ReadonlyArray<readonly [name: string, section: string]> = [
  ["Genèse", "Pentateuque"],
  ["Exode", "Pentateuque"],
  ["Lévitique", "Pentateuque"],
  ["Nombres", "Pentateuque"],
  ["Deutéronome", "Pentateuque"],
  ["Josué", "Livres historiques"],
  ["Juges", "Livres historiques"],
  ["Ruth", "Livres historiques"],
  ["1 Samuel", "Livres historiques"],
  ["2 Samuel", "Livres historiques"],
  ["1 Rois", "Livres historiques"],
  ["2 Rois", "Livres historiques"],
  ["1 Chroniques", "Livres historiques"],
  ["2 Chroniques", "Livres historiques"],
  ["Esdras", "Livres historiques"],
  ["Néhémie", "Livres historiques"],
  ["Esther", "Livres historiques"],
  ["Job", "Livres poétiques"],
  ["Psaumes", "Livres poétiques"],
  ["Proverbes", "Livres poétiques"],
  ["Ecclésiaste", "Livres poétiques"],
  ["Cantique", "Livres poétiques"],
  ["Esaïe", "Prophètes"],
  ["Jérémie", "Prophètes"],
  ["Lamentations", "Prophètes"],
  ["Ezéchiel", "Prophètes"],
  ["Daniel", "Prophètes"],
  ["Osée", "Prophètes"],
  ["Joël", "Prophètes"],
  ["Amos", "Prophètes"],
  ["Abdias", "Prophètes"],
  ["Jonas", "Prophètes"],
  ["Michée", "Prophètes"],
  ["Nahum", "Prophètes"],
  ["Habacuc", "Prophètes"],
  ["Sophonie", "Prophètes"],
  ["Aggée", "Prophètes"],
  ["Zacharie", "Prophètes"],
  ["Malachi", "Prophètes"],
  ["Matthieu", "Évangiles et Actes"],
  ["Marc", "Évangiles et Actes"],
  ["Luc", "Évangiles et Actes"],
  ["Jean", "Évangiles et Actes"],
  ["Actes", "Évangiles et Actes"],
  ["Romains", "Lettres de Paul"],
  ["1 Corinthiens", "Lettres de Paul"],
  ["2 Corinthiens", "Lettres de Paul"],
  ["Galates", "Lettres de Paul"],
  ["Ephésiens", "Lettres de Paul"],
  ["Philippiens", "Lettres de Paul"],
  ["Colossiens", "Lettres de Paul"],
  ["1 Thessaloniciens", "Lettres de Paul"],
  ["2 Thessaloniciens", "Lettres de Paul"],
  ["1 Timothée", "Lettres de Paul"],
  ["2 Timothée", "Lettres de Paul"],
  ["Tite", "Lettres de Paul"],
  ["Philémon", "Lettres de Paul"],
  ["Hébreux", "Autres lettres"],
  ["Jacques", "Autres lettres"],
  ["1 Pierre", "Autres lettres"],
  ["2 Pierre", "Autres lettres"],
  ["1 Jean", "Autres lettres"],
  ["2 Jean", "Autres lettres"],
  ["3 Jean", "Autres lettres"],
  ["Jude", "Autres lettres"],
  ["Apocalypse", "Apocalypse"],
];

/** Les livres 1 à 39 forment l'Ancien Testament, 40 à 66 le Nouveau. */
const OLD_TESTAMENT_LAST = 39;

function testamentOf(id: BookId): Testament {
  return id <= OLD_TESTAMENT_LAST ? "ancien" : "nouveau";
}

function valuesFor(table: Readonly<Record<string, readonly number[]>>, id: BookId): readonly number[] {
  const values = table[String(id)];
  if (values === undefined) {
    throw new Error(`src/data : aucune mesure pour le livre ${id}`);
  }
  return values;
}

const books: readonly Book[] = TABLE.map(([name, section], index) => {
  const id = index + 1;
  return { id, name, testament: testamentOf(id), section, sizes: valuesFor(SIZES, id), durations: valuesFor(DURATIONS, id) };
});

const totalChapters = books.reduce((sum, book) => sum + book.sizes.length, 0);
const totalBytes = books.reduce((sum, book) => sum + book.sizes.reduce((a, b) => a + b, 0), 0);

/** Forme stricte « livre/chapitre » : pas de zéro initial, d'espace, de signe ni de décimale. */
const KEY_PATTERN = /^([1-9]\d*)\/([1-9]\d*)$/;

function bookAt(id: BookId): Book | undefined {
  if (!Number.isInteger(id) || id < 1 || id > books.length) return undefined;
  return books[id - 1];
}

function isValid(ref: ChapterRef): boolean {
  const book = bookAt(ref.book);
  return book !== undefined && Number.isInteger(ref.chapter) && ref.chapter >= 1 && ref.chapter <= book.sizes.length;
}

function chapterValue(ref: ChapterRef, values: "sizes" | "durations"): number {
  if (!isValid(ref)) {
    throw new RangeError(`Chapitre inexistant : ${ref.book}/${ref.chapter}`);
  }
  const value = bookAt(ref.book)?.[values][ref.chapter - 1];
  if (value === undefined) {
    throw new RangeError(`Chapitre inexistant : ${ref.book}/${ref.chapter}`);
  }
  return value;
}

export const catalog: Catalog = {
  books,
  totalChapters,
  totalBytes,

  book(id: BookId): Book | undefined {
    return bookAt(id);
  },

  isValid,

  chaptersOf(id: BookId): readonly ChapterRef[] {
    const book = bookAt(id);
    if (book === undefined) return [];
    return book.sizes.map((_, index) => ({ book: id, chapter: index + 1 }));
  },

  next(ref: ChapterRef): ChapterRef | undefined {
    if (!isValid(ref)) return undefined;
    const book = bookAt(ref.book);
    if (book === undefined) return undefined;
    if (ref.chapter < book.sizes.length) {
      return { book: ref.book, chapter: ref.chapter + 1 };
    }
    if (bookAt(ref.book + 1) !== undefined) {
      return { book: ref.book + 1, chapter: 1 };
    }
    return undefined;
  },

  previous(ref: ChapterRef): ChapterRef | undefined {
    if (!isValid(ref)) return undefined;
    if (ref.chapter > 1) {
      return { book: ref.book, chapter: ref.chapter - 1 };
    }
    const before = bookAt(ref.book - 1);
    if (before !== undefined) {
      return { book: ref.book - 1, chapter: before.sizes.length };
    }
    return undefined;
  },

  sizeOf(ref: ChapterRef): number {
    return chapterValue(ref, "sizes");
  },

  durationOf(ref: ChapterRef): number {
    return chapterValue(ref, "durations");
  },

  label(ref: ChapterRef): string {
    if (!isValid(ref)) {
      throw new RangeError(`Chapitre inexistant : ${ref.book}/${ref.chapter}`);
    }
    return `${bookAt(ref.book)?.name ?? ""} ${ref.chapter}`;
  },

  toKey(ref: ChapterRef): ChapterKey {
    return `${ref.book}/${ref.chapter}` as ChapterKey;
  },

  parseKey(text: string): ChapterRef | undefined {
    const match = KEY_PATTERN.exec(text);
    if (match === null) return undefined;
    const ref: ChapterRef = { book: Number(match[1]), chapter: Number(match[2]) };
    return isValid(ref) ? ref : undefined;
  },
};
