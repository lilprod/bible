import type { ChapterRef } from "../types";
import passagesJson from "./passages.json";
import { THEMES, type PassageRef, type Theme } from "./themes";

/** Verset choisi, avec son texte : il s'affiche sans charger le livre. */
export interface Passage {
  readonly key: string;
  readonly ref: ChapterRef;
  /** Places du premier et du dernier verset dans le chapitre, comme dans public/texte. */
  readonly range: { readonly from: number; readonly to: number };
  /** Numéros de la Segond : « 16 » ou « 24-26 ». */
  readonly numbers: string;
  readonly text: string;
}

const TEXTS = passagesJson as unknown as Readonly<Record<string, readonly [from: number, to: number, text: string]>>;

function passage(ref: PassageRef): Passage {
  const key = ref.join("/");
  const found = TEXTS[key];
  if (!found) throw new RangeError(`src/data : texte manquant pour ${key}, lancer scripts/build-passages.mjs`);
  const [book, chapter, first, last] = ref;
  const [from, to, text] = found;
  return { key, ref: { book, chapter }, range: { from, to }, numbers: last === undefined ? `${first}` : `${first}-${last}`, text };
}

export const passagesOf = (theme: Theme): readonly Passage[] => theme.passages.map(passage);
export const themeById = (id: string): Theme | undefined => THEMES.find((theme) => theme.id === id);

/** Au-delà, l'encart de l'accueil prendrait tout l'écran. */
const DAILY_MAX = 260;
export const DAILY_VERSES: readonly Passage[] = THEMES.flatMap(passagesOf).filter(({ text }) => text.length <= DAILY_MAX);

/** Le même verset toute la journée. Le pas change de thème chaque jour, et tous les versets passent. */
export function verseOfDay(date: Date): Passage {
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const found = DAILY_VERSES[(day * 37) % DAILY_VERSES.length];
  if (!found) throw new RangeError("src/data : aucun verset du jour");
  return found;
}
