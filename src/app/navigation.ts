import { parseRoute, routeHash, type Route } from "./routes";

export interface NavigationSnapshot {
  readonly route: Route;
  /** Adresse normalisée de l'écran : change seulement quand l'écran change. */
  readonly hash: string;
  /** Grand lecteur ouvert : une entrée d'historique à lui, que Retour referme. */
  readonly player: boolean;
  /** Défilement à retrouver sur cet écran. */
  readonly scroll: number;
}

interface EntryState {
  readonly id: string;
  readonly player?: boolean;
  /** Écran précédent, quand l'entrée a été créée par l'application. */
  readonly from?: string;
}

/** La partie du navigateur utilisée, remplaçable dans les tests. */
export interface NavigationWindow extends EventTarget {
  readonly location: { readonly hash: string };
  readonly history: Pick<History, "state" | "pushState" | "replaceState" | "back" | "scrollRestoration">;
  readonly scrollY: number;
  scrollTo(x: number, y: number): void;
}

/** Navigation par hash, au-dessus de l'historique du navigateur. */
export function createNavigation(page: NavigationWindow) {
  const listeners = new Set<() => void>();
  const scrolls = new Map<string, number>();
  let count = 0;
  let closing = false;
  const newId = () => `${Date.now().toString(36)}-${(count += 1)}`;

  function entry(): EntryState {
    const state = page.history.state as EntryState | null;
    if (typeof state?.id === "string") return state;
    const created = { id: newId() };
    page.history.replaceState(created, "");
    return created;
  }

  page.history.scrollRestoration = "manual";
  let current = entry();

  function read(previous?: NavigationSnapshot): NavigationSnapshot {
    const route = parseRoute(page.location.hash);
    const hash = routeHash(route);
    return {
      route: previous?.hash === hash ? previous.route : route,
      hash,
      player: current.player === true,
      scroll: scrolls.get(current.id) ?? 0,
    };
  }

  let snapshot = read();

  function publish(): void {
    snapshot = read(snapshot);
    for (const listener of listeners) listener();
  }

  function push(state: EntryState, hash: string): void {
    scrolls.set(current.id, page.scrollY);
    page.history.pushState(state, "", hash);
    current = state;
  }

  page.addEventListener("popstate", () => {
    closing = false;
    // Le grand lecteur garde la même page : son défilement ne change pas.
    scrolls.set(current.id, page.scrollY);
    current = entry();
    publish();
  });

  function go(route: Route): void {
    const hash = routeHash(route);
    if (hash === snapshot.hash && page.location.hash === hash) {
      page.scrollTo(0, 0);
      return;
    }
    push({ id: newId(), from: snapshot.hash }, hash);
    publish();
  }

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: (): NavigationSnapshot => snapshot,
    go,
    /** Lien « retour » d'un écran : revient en arrière si on en venait, sinon y va. */
    backTo(route: Route): void {
      if (current.from === routeHash(route)) page.history.back();
      else go(route);
    },
    openPlayer(): void {
      if (current.player === true) return;
      push({ ...current, id: newId(), player: true }, snapshot.hash);
      scrolls.set(current.id, page.scrollY);
      publish();
    },
    /** Sans effet si le lecteur est fermé ou en train de l'être : Échap peut arriver deux fois. */
    closePlayer(): void {
      if (current.player !== true || closing) return;
      closing = true;
      page.history.back();
    },
  };
}
