import { PLAYBACK_RATES, type Catalog, type ChapterRef, type PlaybackRate } from "../types";
import { defaultStorage, type KeyValueStorage } from "./env";

/** Même clé et mêmes champs que l'ancien lecteur : sa position est reprise. */
export const PLAYER_KEY = "bible-audio";

export interface Memory {
  readonly ref: ChapterRef;
  readonly time: number;
  readonly rate: PlaybackRate;
  readonly auto: boolean;
  readonly listened: boolean;
}

export const isRate = (value: unknown): value is PlaybackRate =>
  (PLAYBACK_RATES as readonly unknown[]).includes(value);

/** En deçà de cette marge avant la fin, un chapitre est considéré comme terminé. */
const END_MARGIN_SECONDS = 1;

export const resumable = (time: number, duration: number): number =>
  time > 0 && time < duration - END_MARGIN_SECONDS ? time : 0;

function readObject(storage: KeyValueStorage | null): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(storage?.getItem(PLAYER_KEY) ?? "null");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Chaque champ invalide ou absent prend sa valeur par défaut. */
export function readMemory(storage: KeyValueStorage | null, catalog: Catalog): Memory {
  const data = readObject(storage);
  const candidate = { book: data.book as number, chapter: data.chapter as number };
  const valid = typeof data.book === "number" && typeof data.chapter === "number" && catalog.isValid(candidate);
  const ref = valid ? candidate : { book: 1, chapter: 1 };
  const time = valid && typeof data.time === "number" && Number.isFinite(data.time) ? data.time : 0;
  // L'ancien lecteur enregistrait la vitesse sous forme de texte.
  const rate = typeof data.speed === "string" ? Number(data.speed) : data.speed;
  return {
    ref,
    time: resumable(time, catalog.durationOf(ref)),
    rate: isRate(rate) ? rate : 1,
    auto: typeof data.auto === "boolean" ? data.auto : true,
    listened: listenedIn(data),
  };
}

export function writeMemory(storage: KeyValueStorage | null, memory: Memory): void {
  const { ref, time, rate, auto, listened } = memory;
  try {
    storage?.setItem(
      PLAYER_KEY,
      JSON.stringify({ book: ref.book, chapter: ref.chapter, time, speed: rate, auto, listened }),
    );
  } catch {
    // Stockage plein ou indisponible : le lecteur marche quand même.
  }
}

function listenedIn(data: Record<string, unknown>): boolean {
  if (typeof data.listened === "boolean") return data.listened;
  // Ancien lecteur : il enregistrait dès l'ouverture, seule une position prouve une écoute.
  return typeof data.time === "number" && data.time > 0;
}

/**
 * Vrai si l'utilisateur a déjà entendu quelque chose sur cet appareil (première visite sinon,
 * et pas de mini-lecteur). Hors contrat `Player` : à relire à chaque changement du lecteur.
 * Sans stockage, renvoie toujours faux : compléter avec `getSnapshot().status !== "idle"`.
 */
export function hasListened(storage: KeyValueStorage | null = defaultStorage()): boolean {
  return listenedIn(readObject(storage));
}
