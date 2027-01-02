/** Fil d'actualités : les nouveautés livrées avec l'application, et les étapes de la personne. Rien ne vient d'un serveur. */
import { catalog } from "../data";
import { createPersisted } from "./persisted";
import { listenedIn, type Progress } from "./progress";

export interface NewsItem {
  readonly id: string;
  /** Jour de sortie, en heure locale. */
  readonly date: Date;
  readonly title: string;
  readonly text: string;
}

/** De la plus récente à la plus ancienne. Ajouter une entrée en tête signale la nouveauté dans le menu. */
export const RELEASES: readonly NewsItem[] = [
  {
    id: "versets",
    date: new Date(2027, 0, 2),
    title: "Un verset chaque jour",
    text: "L’accueil propose un verset par jour. Dans Recherche, des versets sont réunis par thème : amour, paix, force, pardon…",
  },
  {
    id: "texte",
    date: new Date(2027, 0, 2),
    title: "Le texte, à lire et à partager",
    text: "Lisez le chapitre dans le grand lecteur, à la taille qui vous convient. Touchez un verset pour le surligner ou en faire une image à envoyer.",
  },
  {
    id: "menu",
    date: new Date(2026, 11, 29),
    title: "Un menu et un nouveau logo",
    text: "Le menu réunit vos statistiques, vos écoutes récentes, vos favoris et vos préférences.",
  },
  {
    id: "images",
    date: new Date(2026, 11, 29),
    title: "Des peintures bibliques",
    text: "Chaque livre a son image, choisie parmi des œuvres du Metropolitan Museum of Art.",
  },
  {
    id: "plans",
    date: new Date(2026, 11, 28),
    title: "Plans d’écoute et marque-pages",
    text: "Écoutez la Bible en un an, ou gardez un instant précis avec une note.",
  },
];

const LATEST = RELEASES[0]?.id ?? "";

/** Dernière nouveauté lue. */
export const newsSeen = createPersisted("bible-audio-actualites-vues", (data) => (typeof data === "string" ? data : ""));
export const hasNews = (): boolean => newsSeen.get() !== LATEST;
export function markNewsSeen(): void {
  if (hasNews()) newsSeen.update(() => LATEST);
}

const STEPS_MAX = 20;

/** Livres écoutés en entier, à la date du dernier chapitre fini. */
export function finishedBooks(progress: Progress): readonly NewsItem[] {
  return catalog.books
    .filter((book) => listenedIn(book.id, progress) === book.sizes.length)
    .map((book) => {
      const last = Math.max(...catalog.chaptersOf(book.id).map((ref) => progress[catalog.toKey(ref)] ?? 0));
      return { id: `livre-${book.id}`, date: new Date(last * 1000), title: `${book.name} écouté en entier`, text: "" };
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, STEPS_MAX);
}
