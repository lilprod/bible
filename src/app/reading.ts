/** Réglages du texte en grand : taille des lettres et fond. */
import { createPersisted } from "./persisted";

export const SIZES = [
  { id: "petit", name: "Petit", rem: 1.125 },
  { id: "moyen", name: "Moyen", rem: 1.375 },
  { id: "grand", name: "Grand", rem: 1.75 },
  { id: "tres-grand", name: "Très grand", rem: 2.25 },
] as const;

export const TONES = [
  { id: "livre", name: "Couleur" },
  { id: "sombre", name: "Sombre" },
  { id: "clair", name: "Clair" },
] as const;

export type TextSize = (typeof SIZES)[number]["id"];
export type Tone = (typeof TONES)[number]["id"];

export interface Reading {
  readonly size: TextSize;
  readonly tone: Tone;
}

/** Chaque champ absent ou invalide prend sa valeur par défaut. */
export function parseReading(data: unknown): Reading {
  const { size, tone } = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  return {
    size: SIZES.find(({ id }) => id === size)?.id ?? "moyen",
    tone: TONES.find(({ id }) => id === tone)?.id ?? "livre",
  };
}

export const reading = createPersisted("bible-audio-lecture", parseReading);
export const changeReading = (change: Partial<Reading>): void => reading.update((current) => ({ ...current, ...change }));
export const textSize = (size: TextSize): string => `${SIZES.find(({ id }) => id === size)?.rem ?? SIZES[1].rem}rem`;
