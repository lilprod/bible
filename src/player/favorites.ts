import { catalog as defaultCatalog } from "../data";
import type { Catalog, ChapterKey, ChapterRef, Favorites } from "../types";
import { defaultStorage, type KeyValueStorage } from "./env";

export const FAVORITES_KEY = "bible-audio-favoris";

export interface FavoritesOptions {
  readonly catalog?: Catalog;
  /** `null` : favoris gardés en mémoire seulement. */
  readonly storage?: KeyValueStorage | null;
  /** Source des événements « storage » des autres onglets. */
  readonly window?: EventTarget | null;
  /** Écriture refusée : le changement ne vaut que pour cette ouverture. */
  readonly onUnsaved?: () => void;
}

export function createFavorites(options: FavoritesOptions = {}): Favorites {
  const catalog = options.catalog ?? defaultCatalog;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const page = options.window === undefined ? (globalThis.window ?? null) : options.window;
  const listeners = new Set<() => void>();

  /** `undefined` si le stockage ne répond pas : on garde alors ce qu'on a en mémoire. */
  function read(): Set<ChapterKey> | undefined {
    let text: string | null;
    try {
      if (storage === null) return undefined;
      text = storage.getItem(FAVORITES_KEY);
    } catch {
      return undefined;
    }
    const keys = new Set<ChapterKey>();
    try {
      const list: unknown = JSON.parse(text ?? "[]");
      if (!Array.isArray(list)) return keys;
      for (const item of list) {
        const ref = typeof item === "string" ? catalog.parseKey(item) : undefined;
        if (ref !== undefined) keys.add(catalog.toKey(ref));
      }
    } catch {
      // Données illisibles : aucun favori.
    }
    return keys;
  }

  let snapshot: ReadonlySet<ChapterKey> = read() ?? new Set();
  /** Faux après une écriture refusée : la mémoire fait alors foi, pas le stockage. */
  let writable = true;

  function replace(next: ReadonlySet<ChapterKey>): void {
    if (next.size === snapshot.size && [...next].every((key) => snapshot.has(key))) return;
    snapshot = next;
    for (const listener of [...listeners]) listener();
  }

  page?.addEventListener("storage", (event) => {
    const { key } = event as StorageEvent;
    // `null` : tout le stockage a été vidé.
    if (key !== null && key !== FAVORITES_KEY) return;
    const next = read();
    if (next !== undefined) replace(next);
  });

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    toggle(ref: ChapterRef) {
      if (!catalog.isValid(ref)) return;
      const key = catalog.toKey(ref);
      // Repartir du stockage pour ne pas écraser un autre onglet.
      const next = new Set((writable ? read() : undefined) ?? snapshot);
      if (snapshot.has(key)) next.delete(key);
      else next.add(key);
      try {
        storage?.setItem(FAVORITES_KEY, JSON.stringify([...next]));
        writable = true;
      } catch {
        if (writable) options.onUnsaved?.();
        writable = false; // Stockage plein : le favori vaut pour cette session.
      }
      replace(next);
    },
  };
}
