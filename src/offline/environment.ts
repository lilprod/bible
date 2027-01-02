import { audioUrl, catalog } from "../data";
import type { Catalog, ChapterRef } from "../types";

/** Horloge remplaçable, pour des tests sans attente réelle. */
export interface Clock {
  now(): number;
  /** Renvoie la fonction qui annule le rappel. */
  after(milliseconds: number, callback: () => void): () => void;
}

export interface Channel {
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent) => void) | null;
  close(): void;
}

/** Tout ce que le module attend du navigateur. `undefined` : fonction absente. */
export interface OfflineDependencies {
  readonly catalog: Catalog;
  readonly audioUrl: (ref: ChapterRef) => string;
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  readonly indexedDB: IDBFactory | undefined;
  readonly locks: Pick<LockManager, "request"> | undefined;
  readonly storage: Pick<StorageManager, "estimate" | "persist" | "persisted"> | undefined;
  readonly openChannel: (name: string) => Channel | undefined;
  readonly isOnline: () => boolean;
  readonly isVisible: () => boolean;
  /** Reçoit « online » et « offline ». */
  readonly networkEvents: EventTarget;
  /** Reçoit « visibilitychange ». */
  readonly visibilityEvents: EventTarget;
  readonly clock: Clock;
}

export function browserDependencies(): OfflineDependencies {
  // Les types du DOM les disent toujours présents ; ils manquent hors HTTPS ou sur d'anciens navigateurs.
  const browser: { locks?: LockManager; storage?: StorageManager } = navigator;
  return {
    catalog,
    audioUrl,
    fetch: (url, init) => globalThis.fetch(url, init),
    indexedDB: globalThis.indexedDB,
    locks: browser.locks,
    storage: browser.storage,
    openChannel: (name) => (typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(name)),
    isOnline: () => navigator.onLine,
    isVisible: () => document.visibilityState === "visible",
    networkEvents: window,
    visibilityEvents: document,
    clock: {
      now: () => performance.now(),
      after: (milliseconds, callback) => {
        const id = setTimeout(callback, milliseconds);
        return () => clearTimeout(id);
      },
    },
  };
}
