/** Chapitres écoutés jusqu'au bout, avec la date de la dernière écoute. */
import { catalog } from "../data";
import type { ChapterKey, ChapterRef, PlayerSnapshot } from "../types";
import { createPersisted } from "./persisted";

/** Date en secondes, plus courte à enregistrer que des millisecondes. */
export type Progress = Readonly<Partial<Record<ChapterKey, number>>>;

export const toSeconds = (ms: number): number => Math.floor(ms / 1000);

export function parseProgress(data: unknown): Progress {
  const progress: Partial<Record<ChapterKey, number>> = {};
  if (typeof data !== "object" || data === null || Array.isArray(data)) return progress;
  for (const [text, at] of Object.entries(data)) {
    const ref = catalog.parseKey(text);
    if (ref && typeof at === "number" && Number.isFinite(at) && at > 0) progress[catalog.toKey(ref)] = at;
  }
  return progress;
}

export const progress = createPersisted<Progress>("bible-audio-progression", parseProgress);

/**
 * `since` : début du plan en cours. Une écoute déjà datée depuis garde sa date, pour que
 * réécouter un chapitre ne change pas le jour où sa portion a été finie.
 */
export function markListened(refs: readonly ChapterRef[], now = Date.now(), since = Infinity): void {
  const at = toSeconds(now);
  progress.update((old) => {
    const next = { ...old };
    for (const key of refs.map((ref) => catalog.toKey(ref))) {
      if ((old[key] ?? 0) < since) next[key] = at;
    }
    return next;
  });
}

export function clearListened(refs: readonly ChapterRef[]): void {
  const gone = new Set<string>(refs.map((ref) => catalog.toKey(ref)));
  progress.update((old) => Object.fromEntries(Object.entries(old).filter(([key]) => !gone.has(key))));
}

export function listenedIn(book: number, value: Progress): number {
  return catalog.chaptersOf(book).filter((ref) => value[catalog.toKey(ref)] !== undefined).length;
}

/** Les dernières secondes comptent comme la fin : le lecteur n'annonce pas toujours la toute dernière. */
const END_SECONDS = 10;
/** Part du chapitre qu'on peut passer, sauts cumulés : « +15 s » une ou deux fois ne l'annule pas. */
const tolerated = (duration: number) => Math.min(30, duration / 4);

/**
 * Observe le lecteur et signale chaque chapitre écouté jusqu'à la fin. Aller à la fin avec le
 * curseur ne suffit pas : il faut que le son y passe.
 */
export function createListenTracker(onListened: (ref: ChapterRef) => void) {
  let last: { snapshot: PlayerSnapshot; at: number } | undefined;
  let counted = false;
  /** Secondes du chapitre passées sans être entendues. */
  let skipped = 0;
  const end = (s: PlayerSnapshot) => s.durationSeconds - Math.min(END_SECONDS, s.durationSeconds / 2);
  const enough = (s: PlayerSnapshot) => skipped <= tolerated(s.durationSeconds);

  return (snapshot: PlayerSnapshot, now: number): void => {
    const before = last;
    last = { snapshot, at: now };
    if (!before) return;
    const old = before.snapshot;
    const wasPlaying = old.status === "playing";
    /** Ce que le son a pu parcourir depuis la dernière nouvelle du lecteur. */
    const audible = wasPlaying ? ((now - before.at) / 1000) * old.rate : 0;

    if (old.current.book === snapshot.current.book && old.current.chapter === snapshot.current.chapter) {
      const step = snapshot.positionSeconds - old.positionSeconds;
      // Une seconde de marge : la position n'arrive pas toujours à l'heure.
      if (step > audible + 1) skipped += step - audible;
      else if (step < 0) skipped = Math.max(0, skipped + step);
      if (snapshot.positionSeconds < end(snapshot)) counted = false;
      else if (!counted && wasPlaying && step > 0 && enough(snapshot)) {
        counted = true;
        onListened(snapshot.current);
      }
      return;
    }
    // Écran verrouillé, le navigateur peut taire les positions : le passage au chapitre suivant,
    // après un temps suffisant pour finir le précédent, prouve l'écoute.
    const next = catalog.next(old.current);
    const followed = next?.book === snapshot.current.book && next.chapter === snapshot.current.chapter;
    const heard = old.positionSeconds + audible;
    if (!counted && wasPlaying && followed && snapshot.status !== "error" && heard >= end(old) && enough(old)) onListened(old.current);
    counted = false;
    skipped = snapshot.positionSeconds >= end(snapshot) ? Infinity : 0;
  };
}
