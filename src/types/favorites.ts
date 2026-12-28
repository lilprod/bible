import type { ChapterKey, ChapterRef } from "./catalog";

/** Chapitres favoris, conservés sur l'appareil. Implémenté par `src/player` (sous-projet 4). */
export interface Favorites {
  subscribe(listener: () => void): () => void;
  /** Même référence tant que rien n'a changé. */
  getSnapshot(): ReadonlySet<ChapterKey>;
  toggle(ref: ChapterRef): void;
}
