import { catalog } from "../data";
import type { BookId } from "../types";

export type Route =
  | { readonly screen: "listen" }
  | { readonly screen: "library" }
  | { readonly screen: "downloads" }
  | { readonly screen: "book"; readonly book: BookId };

export const LISTEN: Route = { screen: "listen" };
export const LIBRARY: Route = { screen: "library" };
export const DOWNLOADS: Route = { screen: "downloads" };

const APP_NAME = "Bible audio";

/** Toute adresse inconnue mène à l'écran Écouter. */
export function parseRoute(hash: string): Route {
  if (hash === "#bibliotheque") return LIBRARY;
  if (hash === "#telechargements") return DOWNLOADS;
  const book = /^#livre\/([1-9]\d?)$/.exec(hash);
  if (book && catalog.book(Number(book[1]))) return { screen: "book", book: Number(book[1]) };
  return LISTEN;
}

export function routeHash(route: Route): string {
  switch (route.screen) {
    case "listen":
      return "#ecouter";
    case "library":
      return "#bibliotheque";
    case "downloads":
      return "#telechargements";
    case "book":
      return `#livre/${route.book}`;
  }
}

export function routeTitle(route: Route): string {
  const name =
    route.screen === "listen"
      ? "Écouter"
      : route.screen === "library"
        ? "Bibliothèque"
        : route.screen === "downloads"
          ? "Téléchargements"
          : (catalog.book(route.book)?.name ?? "Livre");
  return `${name} · ${APP_NAME}`;
}
