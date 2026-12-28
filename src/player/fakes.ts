/** Faux navigateur pour les tests du lecteur. */
import { catalog } from "../data";
import type { AudioStore, ChapterRef } from "../types";
import type { AudioElement, Clock, KeyValueStorage } from "./env";
import { createPlayer, type PlayerOptions } from "./player";

export const ref = (book: number, chapter: number): ChapterRef => ({ book, chapter });
export const urlOf = ({ book, chapter }: ChapterRef): string => `https://mp3.test/${book}/${chapter}.mp3`;
export const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export class FakeAudio extends EventTarget implements AudioElement {
  paused = true;
  ended = false;
  duration = NaN;
  currentTime = 0;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  /** Source de chaque appel à play(), dans l'ordre. */
  plays: string[] = [];
  /** Nom de l'erreur avec laquelle le prochain play() sera refusé. */
  refuse: string | null = null;
  #src = "";

  get src(): string {
    return this.#src;
  }

  set src(value: string) {
    this.#src = value;
    this.paused = true;
    this.ended = false;
    this.duration = NaN;
    this.currentTime = 0;
    this.playbackRate = this.defaultPlaybackRate;
  }

  play(): Promise<void> {
    this.plays.push(this.src);
    if (this.refuse !== null) {
      const error = Object.assign(new Error("refus"), { name: this.refuse });
      this.refuse = null;
      return Promise.reject(error);
    }
    this.paused = false;
    this.ended = false;
    return Promise.resolve();
  }

  pause(): void {
    this.paused = true;
  }

  load(): void {}

  removeAttribute(): void {
    this.#src = "";
  }

  emit(type: string): void {
    this.dispatchEvent(new Event(type));
  }

  /** Métadonnées puis début de lecture, comme un navigateur. */
  start(duration = 200): void {
    this.duration = duration;
    this.emit("loadedmetadata");
    if (!this.paused) this.emit("playing");
  }

  at(seconds: number): void {
    this.currentTime = seconds;
    this.emit("timeupdate");
  }

  end(): void {
    this.paused = true;
    this.ended = true;
    this.currentTime = this.duration;
    this.emit("timeupdate");
    this.emit("pause");
    this.emit("ended");
  }
}

export class FakeClock implements Clock {
  time = 1_000_000;
  #timers = new Map<number, { at: number; callback: () => void }>();
  #id = 0;

  now(): number {
    return this.time;
  }

  setTimeout(callback: () => void, ms: number): number {
    this.#timers.set(++this.#id, { at: this.time + ms, callback });
    return this.#id;
  }

  clearTimeout(handle: unknown): void {
    this.#timers.delete(handle as number);
  }

  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const due = [...this.#timers].filter(([, t]) => t.at <= end).sort(([, a], [, b]) => a.at - b.at)[0];
      if (due === undefined) break;
      this.#timers.delete(due[0]);
      this.time = due[1].at;
      due[1].callback();
    }
    this.time = end;
  }
}

export class FakeStorage implements KeyValueStorage {
  values = new Map<string, string>();
  broken = false;

  getItem(key: string): string | null {
    if (this.broken) throw new Error("SecurityError");
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.broken) throw new Error("QuotaExceededError");
    this.values.set(key, value);
  }

  json(key: string): Record<string, unknown> {
    return JSON.parse(this.values.get(key) ?? "{}") as Record<string, unknown>;
  }
}

export class FakeStore implements AudioStore {
  saved = new Set<string>();
  asked: string[] = [];
  /** « hold » : les réponses attendent release(). « fail » : rejet. */
  mode: "ok" | "hold" | "fail" = "ok";
  #held: (() => void)[] = [];

  constructor(...refs: ChapterRef[]) {
    for (const r of refs) this.saved.add(catalog.toKey(r));
  }

  get(r: ChapterRef): Promise<Blob | undefined> {
    const key = catalog.toKey(r);
    this.asked.push(key);
    if (this.mode === "fail") return Promise.reject(new Error("IndexedDB"));
    const answer = () => (this.saved.has(key) ? new Blob([key]) : undefined);
    if (this.mode === "ok") return Promise.resolve(answer());
    return new Promise((resolve) => this.#held.push(() => resolve(answer())));
  }

  async release(): Promise<void> {
    for (const resolve of this.#held.splice(0)) resolve();
    await flush();
  }
}

export class FakeUrls {
  live = new Map<string, Blob>();
  created = 0;

  createObjectURL = (blob: Blob | MediaSource): string => {
    const url = `blob:${++this.created}`;
    this.live.set(url, blob as Blob);
    return url;
  };

  revokeObjectURL = (url: string): void => {
    this.live.delete(url);
  };
}

export class FakeSession {
  metadata: MediaMetadata | null = null;
  playbackState: MediaSessionPlaybackState = "none";
  handlers = new Map<string, MediaSessionActionHandler>();
  position: MediaPositionState | undefined;
  unsupported: string[] = [];

  setActionHandler(action: MediaSessionAction, handler: MediaSessionActionHandler | null): void {
    if (this.unsupported.includes(action)) throw new TypeError("non gérée");
    if (handler) this.handlers.set(action, handler);
  }

  setPositionState(state?: MediaPositionState): void {
    this.position = state;
  }

  setMicrophoneActive(): Promise<void> {
    return Promise.resolve();
  }
  setCameraActive(): Promise<void> {
    return Promise.resolve();
  }
  setScreenshareActive(): Promise<void> {
    return Promise.resolve();
  }

  do(action: MediaSessionAction, seekTime?: number): void {
    this.handlers.get(action)?.(seekTime === undefined ? { action } : { action, seekTime });
  }
}

export class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
  set(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

export function setup(options: { store?: FakeStore; storage?: FakeStorage; session?: FakeSession } = {}) {
  const fakes = {
    audio: new FakeAudio(),
    clock: new FakeClock(),
    storage: options.storage ?? new FakeStorage(),
    store: options.store ?? new FakeStore(),
    urls: new FakeUrls(),
    session: options.session ?? new FakeSession(),
    navigator: { onLine: true },
    document: new FakeDocument(),
    window: new EventTarget(),
  };
  const deps: PlayerOptions = {
    ...fakes,
    audioUrl: urlOf,
    mediaSession: fakes.session as unknown as MediaSession,
    createMetadata: (init) => init as MediaMetadata,
  };
  return { ...fakes, player: createPlayer(deps) };
}
