import type { BookId, ChapterRef } from "../types";
import coversJson from "./covers.json";

/**
 * Œuvres du Metropolitan Museum of Art, toutes dans le domaine public (CC0). Trois tailles dans
 * public/images : `s` et `m` sont gardées sur l'appareil, `l` se charge en ligne par-dessus `m`.
 */
export interface Cover {
  /** « 43 » pour un livre, « 43-13 » pour un chapitre. Sert aussi de nom de fichier. */
  readonly key: string;
  readonly title: string;
  readonly artist: string;
  readonly date: string;
  /** Couleur tirée de l'image, assez foncée pour du texte blanc (7:1, vérifié par les tests). */
  readonly tint: string;
}

const DATA: Readonly<Record<string, Omit<Cover, "key"> & { readonly object: number }>> = coversJson;

/** Chapitres illustrés par l'image d'un autre livre. */
const SHARED: Readonly<Record<string, string>> = {
  "1-22": "58",
  "2-16": "4",
  "2-20": "3",
  "11-3": "20",
  "40-9": "40",
  "40-21": "38",
  "40-28": "43-20",
  "42-10": "59",
  "42-22": "46",
  "43-8": "54",
  "43-19": "50",
  "44-1": "49",
  "44-9": "48",
};

function cover(key: string): Cover | undefined {
  const data = DATA[key];
  return data && { key, title: data.title, artist: data.artist, date: data.date, tint: data.tint };
}

export function bookCover(book: BookId): Cover {
  const found = cover(String(book));
  if (!found) throw new RangeError(`src/data : aucune image pour le livre ${book}`);
  return found;
}

/** L'image du chapitre s'il en a une, sinon celle de son livre. */
export function chapterCover({ book, chapter }: ChapterRef): Cover {
  const key = `${book}-${chapter}`;
  return cover(SHARED[key] ?? key) ?? bookCover(book);
}

export type CoverSize = "s" | "m" | "l";

export const coverUrl = (key: string, size: CoverSize): string => `/images/${key}-${size}.webp`;

/** « Le Jugement de Salomon, Leonaert Bramer, années 1640 ». Certaines œuvres n'ont ni auteur ni date connus. */
export const coverCredit = ({ title, artist, date }: Cover): string => [title, artist, date].filter(Boolean).join(", ");
