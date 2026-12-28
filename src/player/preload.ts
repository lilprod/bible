import type { AudioStore, Catalog, ChapterKey, ChapterRef } from "../types";
import type { Clock } from "./env";

export interface Entry {
  /** `undefined` : lecture du stockage en cours. `null` : pas enregistré (ou stockage en échec). */
  blob: Blob | null | undefined;
  /** Résolue quand `blob` est renseigné. Ne rejette jamais. */
  readonly settled: Promise<void>;
  refreshing: boolean;
}

/**
 * Blobs gardés en mémoire : chapitre courant, suivant et précédent. Safari refuse `play()` après une
 * attente, et `AudioStore.get` est asynchrone : ce cache rend le cas courant synchrone.
 * Aucune URL blob n'est créée ici, une entrée abandonnée ne fuit donc pas.
 */
export function createPreloader(store: AudioStore, catalog: Catalog, clock: Clock) {
  const entries = new Map<ChapterKey, Entry>();

  /** Un stockage qui échoue vaut « pas enregistré » : on tentera le réseau. */
  const get = (ref: ChapterRef): Promise<Blob | null> =>
    new Promise<Blob | undefined>((resolve) => resolve(store.get(ref))).then(
      (blob) => blob ?? null,
      () => null,
    );

  function lookup(ref: ChapterRef): Entry {
    const entry: Entry = {
      blob: undefined,
      refreshing: false,
      settled: get(ref).then((blob) => {
        entry.blob = blob;
      }),
    };
    entries.set(catalog.toKey(ref), entry);
    return entry;
  }

  /** Un chapitre absent a pu être téléchargé depuis. L'entrée reste utilisable pendant la relecture. */
  function refresh(ref: ChapterRef, entry: Entry): void {
    if (entry.blob !== null || entry.refreshing) return;
    entry.refreshing = true;
    void get(ref).then((blob) => {
      entry.blob = blob;
      entry.refreshing = false;
    });
  }

  return {
    peek: (ref: ChapterRef): Entry | undefined => entries.get(catalog.toKey(ref)),

    forget(ref: ChapterRef): void {
      entries.delete(catalog.toKey(ref));
    },

    /** Ne garde que le voisinage de `current` et lit ce qui manque. */
    around(current: ChapterRef): void {
      const wanted = [current, catalog.next(current), catalog.previous(current)].filter((ref) => ref !== undefined);
      const keys = new Set(wanted.map((ref) => catalog.toKey(ref)));
      for (const key of entries.keys()) {
        if (!keys.has(key)) entries.delete(key);
      }
      for (const ref of wanted) {
        const entry = entries.get(catalog.toKey(ref));
        if (entry === undefined) lookup(ref);
        else refresh(ref, entry);
      }
    },

    /**
     * Relit le stockage si nécessaire, puis appelle `done`. Sans réponse après `timeoutMs`,
     * `done(null)` : le réseau prend le relais et la prochaine demande relira le stockage.
     */
    fetch(ref: ChapterRef, timeoutMs: number, done: (blob: Blob | null) => void): void {
      const known = entries.get(catalog.toKey(ref));
      const entry = known !== undefined && known.blob !== null ? known : lookup(ref);
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clock.clearTimeout(timer);
        if (entry.blob === undefined && entries.get(catalog.toKey(ref)) === entry) entries.delete(catalog.toKey(ref));
        done(entry.blob ?? null);
      };
      const timer = clock.setTimeout(finish, timeoutMs);
      void entry.settled.then(finish);
    },
  };
}
