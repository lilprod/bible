import { catalog, SECTIONS, themeById } from "../data";
import type { BookId } from "../types";

/** Écrans ouverts depuis le menu. */
export const PAGES = {
  recents: { hash: "#recents", name: "Récents" },
  stats: { hash: "#statistiques", name: "Stats d’écoute" },
  news: { hash: "#actualites", name: "Fil d’actualités" },
  favorites: { hash: "#favoris", name: "Favoris et marque-pages" },
  settings: { hash: "#preferences", name: "Préférences et confidentialité" },
  help: { hash: "#aide", name: "Aide et à propos" },
} as const;
export type PageId = keyof typeof PAGES;
const PAGE_IDS = Object.keys(PAGES) as PageId[];

export type Route =
  | { readonly screen: PageId }
  | { readonly screen: "listen" }
  | { readonly screen: "search" }
  | { readonly screen: "library" }
  | { readonly screen: "downloads" }
  /** Groupe de livres, numéroté dans l'ordre de `SECTIONS`. */
  | { readonly screen: "section"; readonly section: number }
  /** Versets réunis par thème. */
  | { readonly screen: "theme"; readonly theme: string }
  | { readonly screen: "book"; readonly book: BookId };

export const LISTEN: Route = { screen: "listen" };
export const SEARCH: Route = { screen: "search" };
export const LIBRARY: Route = { screen: "library" };
export const DOWNLOADS: Route = { screen: "downloads" };

const APP_NAME = "Bible audio";

/** Toute adresse inconnue mène à l'accueil. */
export function parseRoute(hash: string): Route {
  if (hash === "#recherche") return SEARCH;
  if (hash === "#bibliotheque") return LIBRARY;
  if (hash === "#telechargements") return DOWNLOADS;
  const page = PAGE_IDS.find((id) => PAGES[id].hash === hash);
  if (page) return { screen: page };
  const section = /^#groupe\/([1-9])$/.exec(hash);
  if (section && SECTIONS[Number(section[1]) - 1]) return { screen: "section", section: Number(section[1]) };
  const theme = /^#theme\/([a-z]+)$/.exec(hash)?.[1];
  if (theme !== undefined && themeById(theme)) return { screen: "theme", theme };
  const book = /^#livre\/([1-9]\d?)$/.exec(hash);
  if (book && catalog.book(Number(book[1]))) return { screen: "book", book: Number(book[1]) };
  return LISTEN;
}

export function routeHash(route: Route): string {
  switch (route.screen) {
    case "listen":
      return "#ecouter";
    case "search":
      return "#recherche";
    case "library":
      return "#bibliotheque";
    case "downloads":
      return "#telechargements";
    case "section":
      return `#groupe/${route.section}`;
    case "theme":
      return `#theme/${route.theme}`;
    case "book":
      return `#livre/${route.book}`;
    default:
      return PAGES[route.screen].hash;
  }
}

function routeName(route: Route): string {
  switch (route.screen) {
    case "listen":
      return "Accueil";
    case "search":
      return "Recherche";
    case "library":
      return "Bibliothèque";
    case "downloads":
      return "Téléchargements";
    case "section":
      return SECTIONS[route.section - 1]?.name ?? "Livres";
    case "theme":
      return themeById(route.theme)?.name ?? "Versets";
    case "book":
      return catalog.book(route.book)?.name ?? "Livre";
    default:
      return PAGES[route.screen].name;
  }
}

export const routeTitle = (route: Route): string => `${routeName(route)} · ${APP_NAME}`;
