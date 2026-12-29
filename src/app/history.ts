/** Ce qui a été écouté, et combien de temps chaque jour. Gardé sur l'appareil, jamais envoyé. */
import { catalog } from "../data";
import type { ChapterRef, PlayerSnapshot } from "../types";
import { createPersisted } from "./persisted";
import { toSeconds } from "./progress";

export interface Recent {
  readonly ref: ChapterRef;
  /** Dernière écoute, en secondes. */
  readonly at: number;
  /** Où reprendre. 0 : au début. */
  readonly seconds: number;
}

/** Secondes d'écoute par jour, sous la clé « 2026-12-29 » (date de l'appareil). */
export type Days = Readonly<Record<string, number>>;

const RECENTS_MAX = 50;
/** Près d'une extrémité, on repart du début. */
const EDGE_SECONDS = 10;

const isObject = (data: unknown): data is Record<string, unknown> => typeof data === "object" && data !== null && !Array.isArray(data);
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function parseRecents(data: unknown): readonly Recent[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return data
    .flatMap((item: unknown): Recent[] => {
      if (!isObject(item) || !isObject(item.ref) || !isTime(item.at) || !isTime(item.seconds)) return [];
      const { book, chapter } = item.ref;
      if (typeof book !== "number" || typeof chapter !== "number" || !catalog.isValid({ book, chapter })) return [];
      const key = catalog.toKey({ book, chapter });
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ ref: { book, chapter }, at: item.at, seconds: item.seconds }];
    })
    .slice(0, RECENTS_MAX);
}

export function parseDays(data: unknown): Days {
  if (!isObject(data)) return {};
  return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, number] => /^\d{4}-\d\d-\d\d$/.test(entry[0]) && isTime(entry[1])));
}

/** Du plus récent au plus ancien. */
export const recents = createPersisted("bible-audio-recents", parseRecents);
export const listeningDays = createPersisted("bible-audio-temps", parseDays);

export function dayKey(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function remember(ref: ChapterRef, position: number, now: number): void {
  const inside = position >= EDGE_SECONDS && position < catalog.durationOf(ref) - EDGE_SECONDS;
  const entry = { ref: { book: ref.book, chapter: ref.chapter }, at: toSeconds(now), seconds: inside ? Math.floor(position) : 0 };
  recents.update((all) => [entry, ...all.filter((item) => item.ref.book !== ref.book || item.ref.chapter !== ref.chapter)].slice(0, RECENTS_MAX));
}

export function addTime(seconds: number, now: number): void {
  const key = dayKey(new Date(now));
  listeningDays.update((days) => ({ ...days, [key]: Math.round(((days[key] ?? 0) + seconds) * 10) / 10 }));
}

export function clearHistory(): void {
  recents.update(() => []);
  listeningDays.update(() => ({}));
}

const sameChapter = (a: ChapterRef, b: ChapterRef) => a.book === b.book && a.chapter === b.chapter;

/** Écriture espacée : le stockage n'est pas sollicité à chaque seconde. */
const SAVE_EVERY = 15;

/** Observe le lecteur : compte le temps où le son avance vraiment, et retient les chapitres lancés. */
export function createHistoryKeeper() {
  let last: { snapshot: PlayerSnapshot; at: number } | undefined;
  let pending = 0;

  function flush(now: number): void {
    if (!last || pending <= 0) return;
    addTime(pending, now);
    pending = 0;
    remember(last.snapshot.current, last.snapshot.positionSeconds, now);
  }

  return {
    observe(snapshot: PlayerSnapshot, now: number): void {
      const before = last;
      const old = before?.snapshot;
      const same = old !== undefined && sameChapter(old.current, snapshot.current);
      if (before && old?.status === "playing") {
        const elapsed = Math.max(0, now - before.at) / 1000;
        // Même chapitre : l'avancée du son borne le temps, une attente du réseau ne compte pas.
        const heard = same ? Math.min(elapsed, Math.max(0, snapshot.positionSeconds - old.positionSeconds) / old.rate) : elapsed;
        pending += heard;
        // Le chapitre quitté garde sa place exacte ; fini, il repart du début.
        if (!same) {
          last = { snapshot: { ...old, positionSeconds: old.positionSeconds + elapsed * old.rate }, at: now };
          flush(now);
        }
      }
      last = { snapshot, at: now };
      const playing = snapshot.status === "playing";
      if (playing && !(same && old.status === "playing")) remember(snapshot.current, snapshot.positionSeconds, now);
      if (pending >= SAVE_EVERY || !playing) flush(now);
    },
    /** À appeler quand la page passe en arrière-plan : elle peut ne jamais revenir. */
    flush,
  };
}

/** Un jour compte à partir d'une minute d'écoute. */
const DAY_MIN_SECONDS = 60;

export interface ListeningStats {
  /** Les 7 derniers jours, aujourd'hui en dernier. */
  readonly week: readonly { readonly date: Date; readonly seconds: number }[];
  readonly weekSeconds: number;
  readonly totalSeconds: number;
  /** Nombre de jours avec une écoute. Pas de « jours de suite » : manquer un jour ne fait rien perdre. */
  readonly activeDays: number;
  /** Premier jour compté. */
  readonly since: Date | null;
}

export function listeningStats(days: Days, now: Date): ListeningStats {
  const dayBefore = (count: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - count);
  const on = (date: Date) => days[dayKey(date)] ?? 0;
  const week = [6, 5, 4, 3, 2, 1, 0].map((count) => ({ date: dayBefore(count), seconds: on(dayBefore(count)) }));
  const first = Object.keys(days).sort()[0];
  const [year = 0, month = 1, day = 1] = (first ?? "").split("-").map(Number);
  return {
    week,
    weekSeconds: week.reduce((sum, item) => sum + item.seconds, 0),
    totalSeconds: Object.values(days).reduce((sum, seconds) => sum + seconds, 0),
    activeDays: Object.values(days).filter((seconds) => seconds >= DAY_MIN_SECONDS).length,
    since: first === undefined ? null : new Date(year, month - 1, day),
  };
}

/** Regroupe du plus récent au plus ancien : « Aujourd'hui », « Hier », « Cette semaine », « Plus tôt ». */
export function groupRecents(all: readonly Recent[], now: Date): { title: string; items: Recent[] }[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const groups: { title: string; items: Recent[] }[] = [];
  for (const item of all) {
    const date = new Date(item.at * 1000);
    const age = Math.round((today.getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000);
    const title = age <= 0 ? "Aujourd’hui" : age === 1 ? "Hier" : age < 7 ? "Ces 7 derniers jours" : "Plus tôt";
    const group = groups.find((other) => other.title === title);
    if (group) group.items.push(item);
    else groups.push({ title, items: [item] });
  }
  return groups;
}
