/** Numéro du livre, de 1 (Genèse) à 66 (Apocalypse). Sert aussi à former l'adresse du MP3. */
export type BookId = number;

export type Testament = "ancien" | "nouveau";

/** Chapitre désigné par son livre et son numéro, tous deux à partir de 1. */
export interface ChapterRef {
  readonly book: BookId;
  readonly chapter: number;
}

/** Forme texte d'un ChapterRef, « 43/3 » pour Jean 3 : clé de stockage et lien `#43/3`. */
export type ChapterKey = `${number}/${number}`;

export interface Book {
  readonly id: BookId;
  readonly name: string;
  readonly testament: Testament;
  /** Regroupement affiché, par exemple « Pentateuque ». */
  readonly section: string;
  /**
   * Taille en octets de chaque MP3 : `sizes[0]` pour le chapitre 1.
   * Sa longueur est le nombre de chapitres.
   */
  readonly sizes: readonly number[];
  /** Durée en secondes de chaque MP3, dans le même ordre que `sizes`. */
  readonly durations: readonly number[];
}

/** Implémenté par `src/data` (sous-projet 1), sans dépendance au navigateur. */
export interface Catalog {
  /** Les 66 livres, dans l'ordre. */
  readonly books: readonly Book[];
  readonly totalChapters: number;
  readonly totalBytes: number;
  book(id: BookId): Book | undefined;
  isValid(ref: ChapterRef): boolean;
  /** Tous les chapitres d'un livre, dans l'ordre. Liste vide si le livre n'existe pas. */
  chaptersOf(id: BookId): readonly ChapterRef[];
  /** Chapitre suivant ou précédent, en changeant de livre si besoin. */
  next(ref: ChapterRef): ChapterRef | undefined;
  previous(ref: ChapterRef): ChapterRef | undefined;
  /** Taille attendue du MP3. Lève une RangeError si le chapitre n'existe pas. */
  sizeOf(ref: ChapterRef): number;
  /** Durée en secondes, connue sans charger le MP3. Lève une RangeError si le chapitre n'existe pas. */
  durationOf(ref: ChapterRef): number;
  /** « Jean 3 ». Lève une RangeError si le chapitre n'existe pas. */
  label(ref: ChapterRef): string;
  toKey(ref: ChapterRef): ChapterKey;
  /** `undefined` si le texte est mal formé ou désigne un chapitre inexistant. */
  parseKey(text: string): ChapterRef | undefined;
}
