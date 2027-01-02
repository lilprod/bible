import { describe, expect, it } from "vitest";
import { catalog } from "../data";
import type { ChapterDownload, ChapterKey } from "../types";
import { createNavigation, type NavigationWindow } from "./navigation";
import { parseRoute, routeHash, routeTitle } from "./routes";
import {
  announcements,
  coarseDownloads,
  commandFor,
  countReady,
  homeBooks,
  listedBooks,
  missingFromBible,
  nextSleepTick,
  sleepLeft,
  splitListed,
  totals,
} from "./selectors";
import { removalText, spaceWarning } from "./texts";

const RUTH = 8;
const downloads = (entries: [ChapterKey, ChapterDownload][]) => new Map(entries);
const ready: ChapterDownload = { status: "ready" };
const receiving = (receivedBytes: number): ChapterDownload => ({ status: "downloading", receivedBytes });
const plain = (text: string) => text.replace(/\u00a0/g, " ");

describe("adresses", () => {
  it("lit les noms français et les livres", () => {
    for (const hash of ["#ecouter", "#recherche", "#groupe/1", "#groupe/8", "#theme/paix", "#bibliotheque", "#telechargements", "#livre/43", "#recents", "#statistiques", "#actualites", "#favoris", "#preferences", "#aide"]) {
      expect(routeHash(parseRoute(hash))).toBe(hash);
    }
  });

  it("mène à Écouter pour toute adresse inconnue", () => {
    for (const hash of ["", "#", "#contenu", "#groupe/0", "#groupe/9", "#theme/", "#theme/inconnu", "#livre/0", "#livre/67", "#livre/08", "#livre/8/1", "#43/3"]) {
      expect(parseRoute(hash)).toEqual({ screen: "listen" });
    }
  });

  it("nomme la page", () => {
    expect(routeTitle(parseRoute("#livre/43"))).toBe("Jean · Bible audio");
    expect(routeTitle(parseRoute("#telechargements"))).toBe("Téléchargements · Bible audio");
  });
});

/** Historique de navigateur réduit à une pile. */
function fakeWindow(start = "") {
  const stack = [{ state: null as unknown, hash: start }];
  let index = 0;
  const target = new EventTarget();
  const page = Object.assign(target, {
    scrollY: 0,
    scrollTo(_x: number, y: number) {
      page.scrollY = y;
    },
    location: {
      get hash() {
        return stack[index]?.hash ?? "";
      },
    },
    history: {
      scrollRestoration: "auto" as ScrollRestoration,
      get state() {
        return stack[index]?.state;
      },
      pushState(state: unknown, _title: string, url?: string | URL | null) {
        stack.splice(index + 1, stack.length, { state, hash: String(url) });
        index += 1;
      },
      replaceState(state: unknown) {
        stack[index] = { state, hash: stack[index]?.hash ?? "" };
      },
      back() {
        if (index === 0) return;
        index -= 1;
        target.dispatchEvent(new Event("popstate"));
      },
    },
  });
  return { page: page satisfies NavigationWindow, depth: () => index };
}

describe("navigation", () => {
  it("retrouve l'écran et le défilement au retour", () => {
    const { page } = fakeWindow("#bibliotheque");
    const navigation = createNavigation(page);
    page.scrollY = 900;
    navigation.go({ screen: "book", book: RUTH });
    expect(navigation.getSnapshot()).toMatchObject({ hash: "#livre/8", scroll: 0 });
    navigation.backTo({ screen: "library" });
    expect(navigation.getSnapshot()).toMatchObject({ hash: "#bibliotheque", scroll: 900 });
  });

  it("ferme le grand lecteur par Retour, une seule fois même après deux demandes", () => {
    const { page, depth } = fakeWindow("#ecouter");
    const navigation = createNavigation(page);
    navigation.go({ screen: "library" });
    navigation.openPlayer();
    navigation.openPlayer();
    expect(navigation.getSnapshot()).toMatchObject({ hash: "#bibliotheque", player: true });
    expect(depth()).toBe(2);
    navigation.closePlayer();
    navigation.closePlayer();
    expect(navigation.getSnapshot()).toMatchObject({ hash: "#bibliotheque", player: false });
    expect(depth()).toBe(1);
  });

  it("garde la même route tant que l'écran ne change pas", () => {
    const { page } = fakeWindow("#livre/8");
    const navigation = createNavigation(page);
    const { route } = navigation.getSnapshot();
    navigation.openPlayer();
    expect(navigation.getSnapshot().route).toBe(route);
  });
});

describe("sélecteurs", () => {
  it("ignore la progression pour les listes et la garde par quarts pour la grille", () => {
    const size = catalog.sizeOf({ book: RUTH, chapter: 1 });
    const first = coarseDownloads(downloads([["8/1", receiving(10)]]), 0);
    expect(coarseDownloads(downloads([["8/1", receiving(size / 2)]]), 0, first)).toBe(first);
    const grid = coarseDownloads(downloads([["8/1", receiving(10)]]), 4);
    expect(coarseDownloads(downloads([["8/1", receiving(20)]]), 4, grid)).toBe(grid);
    expect(coarseDownloads(downloads([["8/1", receiving(Math.ceil(size / 2))]]), 4, grid)).not.toBe(grid);
    expect(coarseDownloads(downloads([["8/1", ready]]), 4, grid)).not.toBe(grid);
  });

  it("liste les livres, le livre en cours de téléchargement en tête", () => {
    const signature = listedBooks(downloads([["1/1", ready], ["8/1", { status: "queued" }], ["65/1", receiving(1)]]));
    expect(signature).toBe("1:partial,8:queued,65:downloading");
    const { active, kept } = splitListed(signature);
    expect(active.map((entry) => entry.book.name)).toEqual(["Jude", "Ruth"]);
    expect(kept.map((entry) => entry.book.name)).toEqual(["Genèse"]);
    expect(splitListed("")).toEqual({ active: [], kept: [] });
    expect(countReady(downloads([["1/1", ready], ["8/1", receiving(1)]]))).toBe(1);
  });

  it("annonce fins, échecs et suppressions, jamais la progression", () => {
    expect(announcements("8:downloading", "8:downloading")).toEqual([]);
    expect(announcements("8:downloading", "8:ready")).toEqual(["Ruth est disponible hors ligne."]);
    expect(announcements("8:queued", "8:failed")).toEqual(["Échec du téléchargement de Ruth."]);
    expect(announcements("8:ready", "")).toEqual(["Ruth n’est plus sur cet appareil."]);
    expect(announcements("", "8:ready")).toEqual([]);
  });

  it("compte ce qui manque de la Bible et les octets d'une file", () => {
    expect(missingFromBible(new Map()).bytes).toBe(catalog.totalBytes);
    const some = missingFromBible(downloads([["8/1", ready], ["8/2", { status: "queued" }]]));
    expect(some.refs).toHaveLength(catalog.totalChapters - 2);
    const ruth = catalog.book(RUTH);
    expect(ruth && totals([ruth], downloads([["8/1", ready]])).received).toBe(catalog.sizeOf({ book: RUTH, chapter: 1 }));
  });

  it("calcule la minuterie en minutes arrondies vers le haut", () => {
    expect(sleepLeft(null, 0)).toBeNull();
    expect(sleepLeft("end-of-chapter", 0)).toBe("end-of-chapter");
    expect(sleepLeft(15 * 60_000, 0)).toBe(15);
    expect(sleepLeft(15 * 60_000, 1)).toBe(15);
    expect(sleepLeft(15 * 60_000, 60_000)).toBe(14);
    expect(sleepLeft(1000, 5000)).toBe(1);
    expect(nextSleepTick(90_000, 0)).toBe(30_000);
    expect(nextSleepTick(60_000, 0)).toBe(60_000);
  });

  it("bascule lecture et pause sur le chapitre en cours", () => {
    const current = { book: RUTH, chapter: 2 };
    expect(commandFor({ current, status: "playing" }, { ...current })).toBe("pause");
    expect(commandFor({ current, status: "loading" }, current)).toBe("pause");
    expect(commandFor({ current, status: "paused" }, current)).toBe("play");
    expect(commandFor({ current, status: "error" }, current)).toBe("play");
    expect(commandFor({ current, status: "playing" }, { book: RUTH, chapter: 3 })).toBe("open");
  });
});

describe("messages", () => {
  it("dit ce qui va se passer", () => {
    const { title, text } = removalText("Jean", 19_800_000);
    expect(title).toBe("Supprimer Jean de cet appareil ?");
    expect(plain(text)).toBe("Vous récupérez 19,8 Mo. Vos favoris et votre position sont gardés.");
  });

  it("prévient seulement si la place manque", () => {
    expect(spaceWarning(100, null)).toBeNull();
    expect(spaceWarning(100, 100)).toBeNull();
    expect(plain(spaceWarning(1_520_000_000, 200_000_000) ?? "")).toContain("il faut 1,52 Go et il reste 200 Mo");
  });
});

describe("accès rapides de l'accueil", () => {
  it("montre six livres : les plus récents, les favoris, puis des classiques", () => {
    expect(homeBooks({}, [])).toEqual([19, 43, 1, 20, 40, 45]);
    expect(homeBooks({ "8/1": 10, "8/2": 40, "43/1": 30, "2/1": 20 }, [66, 8])).toEqual([8, 43, 2, 66, 19, 1]);
  });
});
