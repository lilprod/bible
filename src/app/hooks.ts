import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ChapterDownload, ChapterKey, PauseReason, PlayerSnapshot, StorageStatus } from "../types";
import { coarseDownloads, countReady, nextSleepTick, sleepLeft } from "./selectors";
import { database, downloads, favorites, player } from "./services";

/** Sélection : le composant ne se redessine que si le résultat change. */
function useSelected<T>(subscribe: (listener: () => void) => () => void, read: () => T, equal: (a: T, b: T) => boolean): T {
  const last = useRef<{ value: T } | null>(null);
  return useSyncExternalStore(subscribe, () => {
    const value = read();
    if (last.current && equal(last.current.value, value)) return last.current.value;
    last.current = { value };
    return value;
  });
}

export function usePlayer<T>(select: (snapshot: PlayerSnapshot) => T): T {
  return useSyncExternalStore(player.subscribe, () => select(player.getSnapshot()));
}

export function useDownloads<T>(
  select: (chapters: ReadonlyMap<ChapterKey, ChapterDownload>) => T,
  equal: (a: T, b: T) => boolean = Object.is,
): T {
  return useSelected(downloads.subscribe, () => select(downloads.getSnapshot().chapters), equal);
}

function derived(steps: number) {
  let source: ReadonlyMap<ChapterKey, ChapterDownload> | undefined;
  let value: ReadonlyMap<ChapterKey, ChapterDownload> = new Map();
  return () => {
    const chapters = downloads.getSnapshot().chapters;
    if (chapters !== source) {
      source = chapters;
      value = coarseDownloads(chapters, steps, value);
    }
    return value;
  };
}
const statuses = derived(0);
const quarters = derived(4);

/** États des chapitres sans leur avancement : pour les listes de livres. */
export const useStatuses = () => useSyncExternalStore(downloads.subscribe, statuses);
/** Avancement par quarts : pour la grille des chapitres. */
export const useGridDownloads = () => useSyncExternalStore(downloads.subscribe, quarters);

export function usePaused(): PauseReason | null {
  return useSyncExternalStore(downloads.subscribe, () => downloads.getSnapshot().paused);
}

export function useReadyCount(): number {
  return useDownloads(countReady);
}

export function useDatabase() {
  return useSyncExternalStore(database.subscribe, database.get);
}

export function useFavorites() {
  return useSyncExternalStore(favorites.subscribe, favorites.getSnapshot);
}

function subscribeNetwork(listener: () => void): () => void {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeNetwork, () => navigator.onLine);
}

/** Relu quand un chapitre arrive ou part, jamais à chaque progression. */
export function useStorage(): StorageStatus | null {
  const ready = useReadyCount();
  const state = useDatabase();
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const loaded = useRef(false);
  useEffect(() => {
    let current = true;
    // Sans délai à la première lecture ; ensuite, les changements rapprochés sont regroupés.
    const timer = setTimeout(
      () => {
        loaded.current = true;
        downloads.storage().then(
          (next) => current && setStatus(next),
          () => current && setStatus(null),
        );
      },
      loaded.current ? 250 : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [ready, state]);
  return status;
}

function subscribeDay(listener: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const waitForMidnight = () => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(() => {
      listener();
      waitForMidnight();
    }, midnight.getTime() - now.getTime() + 500);
  };
  waitForMidnight();
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** Redessine à minuit, ou au retour dans l'application si le jour a changé. */
export function useToday(): string {
  return useSyncExternalStore(subscribeDay, () => new Date().toDateString());
}

export function useSleepLeft() {
  const sleepAt = usePlayer((s) => s.sleepAt);
  const [, setTick] = useState(0);
  const now = Date.now();
  const left = sleepLeft(sleepAt, now);
  useEffect(() => {
    if (typeof sleepAt !== "number") return;
    const timer = setTimeout(() => setTick((n) => n + 1), nextSleepTick(sleepAt, Date.now()));
    return () => clearTimeout(timer);
  }, [sleepAt, left]);
  return left;
}

/**
 * Quand le bouton qui avait le focus disparaît (un état en remplace un autre), le focus reste
 * près de là : premier bouton du même élément de liste ou du bloc, sinon le contenu.
 */
export function useKeepFocus<T extends HTMLElement>(): (node: T | null) => (() => void) | undefined {
  return useCallback((node: T | null) => {
    if (!node) return undefined;
    let last: Element | null = null;
    let row: string | null = null;
    const remember = (event: Event) => {
      last = event.target as Element;
      row = last.closest("li")?.querySelector("button")?.textContent ?? null;
    };
    const observer = new MutationObserver(() => {
      if (!last || last.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
      last = null;
      const buttons = [...node.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
      const target = row === null ? buttons[0] : buttons.find((button) => button.textContent === row);
      (target ?? document.getElementById("contenu"))?.focus({ preventScroll: true });
    });
    node.addEventListener("focusin", remember);
    observer.observe(node, { childList: true, subtree: true });
    return () => {
      node.removeEventListener("focusin", remember);
      observer.disconnect();
    };
  }, []);
}
