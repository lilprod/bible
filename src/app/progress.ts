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

export function markListened(refs: readonly ChapterRef[], now = Date.now()): void {
  const at = toSeconds(now);
  progress.update((old) => ({ ...old, ...Object.fromEntries(refs.map((ref) => [catalog.toKey(ref), at])) }));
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
/** Bond toléré au-delà du temps écoulé : « +15 s » près de la fin ne fait pas perdre le chapitre. */
const TOLERATED_JUMP = 20;

/**
 * Observe le lecteur et signale chaque chapitre écouté jusqu'à la fin. Aller à la fin avec le
 * curseur ne suffit pas : il faut que le son y passe.
 */
export function createListenTracker(onListened: (ref: ChapterRef) => void) {
  let last: { snapshot: PlayerSnapshot; at: number } | undefined;
  let counted = false;
  /** Arrivé à la fin par un saut : les dernières secondes ne comptent pas. */
  let jumped = false;
  return (snapshot: PlayerSnapshot, now: number): void => {
    const before = last;
    last = { snapshot, at: now };
    if (!before) return;
    const old = before.snapshot;
    const wasPlaying = old.status === "playing";
    const end = (s: PlayerSnapshot) => s.durationSeconds - Math.min(END_SECONDS, s.durationSeconds / 2);

    if (old.current.book === snapshot.current.book && old.current.chapter === snapshot.current.chapter) {
      const step = snapshot.positionSeconds - old.positionSeconds;
      if (snapshot.positionSeconds < end(snapshot)) {
        counted = false;
        jumped = false;
        return;
      }
      if (step > ((now - before.at) / 1000) * snapshot.rate + TOLERATED_JUMP) jumped = true;
      if (!counted && !jumped && wasPlaying && step > 0) {
        counted = true;
        onListened(snapshot.current);
      }
      return;
    }
    // Écran verrouillé, le navigateur peut taire les positions : le passage au chapitre suivant,
    // après un temps suffisant pour finir le précédent, prouve l'écoute.
    const next = catalog.next(old.current);
    const followed = next?.book === snapshot.current.book && next.chapter === snapshot.current.chapter;
    const heard = old.positionSeconds + ((now - before.at) / 1000) * old.rate;
    if (!counted && !jumped && wasPlaying && followed && snapshot.status !== "error" && heard >= end(old)) onListened(old.current);
    counted = false;
    jumped = snapshot.positionSeconds >= end(snapshot);
  };
}
