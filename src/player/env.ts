/** Dépendances navigateur du lecteur, toutes remplaçables dans les tests. */

/** La partie de HTMLAudioElement utilisée par le lecteur. */
export interface AudioElement {
  src: string;
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  readonly ended: boolean;
  playbackRate: number;
  defaultPlaybackRate: number;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  removeAttribute(name: string): void;
  addEventListener(type: string, listener: () => void): void;
}

export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export interface Clock {
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export type ObjectUrls = Pick<typeof URL, "createObjectURL" | "revokeObjectURL">;

export interface PageDocument extends EventTarget {
  readonly visibilityState: DocumentVisibilityState;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>),
};

/** `null` si le navigateur refuse l'accès (navigation privée, données bloquées). */
export function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
