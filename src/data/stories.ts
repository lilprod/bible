import type { ChapterRef } from "../types";
import { catalog } from "./catalog";

/** Chapitre proposé à l'accueil, avec le nom du récit qu'on y entend. */
export interface Story {
  readonly ref: ChapterRef;
  readonly title: string;
}

const story = (book: number, chapter: number, title: string): Story => ({ ref: { book, chapter }, title });

export const GREAT_STORIES: readonly Story[] = [
  story(1, 1, "La création"),
  story(1, 7, "Noé et le déluge"),
  story(1, 22, "Abraham et Isaac"),
  story(1, 40, "Joseph et les songes"),
  story(2, 2, "Moïse sauvé des eaux"),
  story(2, 3, "Le buisson ardent"),
  story(2, 16, "La manne au désert"),
  story(2, 20, "Les dix commandements"),
  story(6, 10, "Josué et le soleil arrêté"),
  story(7, 16, "Samson et Dalila"),
  story(9, 16, "David choisi comme roi"),
  story(11, 3, "Le jugement de Salomon"),
  story(11, 10, "La reine de Saba"),
  story(17, 5, "Esther devant le roi"),
  story(27, 2, "Daniel et le songe du roi"),
  story(32, 1, "Jonas et le grand poisson"),
];

export const LIFE_OF_JESUS: readonly Story[] = [
  story(42, 1, "L’annonce à Marie"),
  story(42, 2, "La naissance de Jésus"),
  story(40, 2, "La visite des mages"),
  story(40, 3, "Le baptême de Jésus"),
  story(40, 4, "Jésus au désert"),
  story(43, 4, "La Samaritaine au puits"),
  story(40, 9, "L’appel de Matthieu"),
  story(41, 4, "La tempête apaisée"),
  story(43, 6, "Les pains multipliés"),
  story(42, 10, "Le bon Samaritain"),
  story(43, 9, "L’aveugle guéri"),
  story(41, 10, "Jésus et les enfants"),
  story(40, 21, "L’entrée à Jérusalem"),
  story(42, 22, "Le dernier repas"),
  story(40, 27, "Jésus devant Pilate"),
  story(43, 19, "La croix"),
  story(43, 20, "La résurrection"),
  story(42, 24, "Sur le chemin d’Emmaüs"),
  story(44, 1, "L’Ascension"),
  story(44, 2, "La Pentecôte"),
];

export const STORIES: readonly Story[] = [...GREAT_STORIES, ...LIFE_OF_JESUS, story(44, 9, "La conversion de Paul")];

const ref = (book: number, chapter: number): ChapterRef => ({ book, chapter });

/** Chapitres connus pour leur ton paisible. */
export const CALM: readonly ChapterRef[] = [
  ref(19, 23),
  ref(43, 14),
  ref(23, 40),
  ref(50, 4),
  ref(46, 13),
  ref(40, 6),
  ref(45, 8),
  ref(21, 3),
  ref(62, 4),
  ref(66, 21),
];

const DAILY: readonly ChapterRef[] = [
  ...STORIES.map((item) => item.ref),
  ...CALM,
  ...[1, 8, 27, 34, 46, 51, 63, 91, 103, 121, 139, 150].map((chapter) => ref(19, chapter)),
  ref(5, 6),
  ref(8, 1),
  ref(20, 3),
  ref(23, 53),
  ref(25, 3),
  ref(40, 5),
  ref(42, 15),
  ref(43, 1),
  ref(43, 10),
  ref(49, 6),
  ref(58, 11),
  ref(59, 1),
];

/** Le même chapitre toute la journée, un autre le lendemain. 23 ne divise pas la longueur : tous passent. */
export function chapterOfDay(date: Date): ChapterRef {
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return DAILY[(day * 23) % DAILY.length] ?? ref(19, 23);
}
export const DAILY_COUNT = DAILY.length;

export const storyAt = ({ book, chapter }: ChapterRef): Story | undefined =>
  STORIES.find((item) => item.ref.book === book && item.ref.chapter === chapter);

export interface BookSection {
  readonly id: number;
  readonly name: string;
  /** Fond de la carte : le texte blanc y reste lisible (7:1). */
  readonly color: string;
  readonly cover: string;
}

const LOOKS = [
  ["#7a2a20", "3"],
  ["#6a4a10", "10"],
  ["#24467c", "13"],
  ["#1d5647", "37"],
  ["#7d3412", "43"],
  ["#4a3a7a", "45"],
  ["#5c4632", "60"],
  ["#74284a", "66"],
] as const;

/** Les groupes de livres, dans l'ordre. `id` part de 1. */
export const SECTIONS: readonly BookSection[] = [...new Set(catalog.books.map((book) => book.section))].map((name, index) => {
  const [color, cover] = LOOKS[index] ?? LOOKS[0];
  return { id: index + 1, name, color, cover };
});
