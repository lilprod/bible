import { IDBFactory } from "fake-indexeddb";
import { catalog as realCatalog } from "../data";
import type { Catalog, ChapterKey, ChapterRef } from "../types";
import { createOffline, type Channel, type Clock, type Offline, type OfflineDependencies } from "./index";

/** Outils de test : un faux navigateur, dont chaque « onglet » partage base, verrou, canal et serveur. */

export const SIZE = 100;
export const catalog: Catalog = { ...realCatalog, sizeOf: () => SIZE };

export function ruth(...chapters: number[]): ChapterRef[] {
  return chapters.map((chapter) => ({ book: 8, chapter }));
}

const turn = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Laisse aboutir tout ce qui ne dépend ni du serveur ni de l'horloge. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 80; i += 1) await turn();
}

export class FakeClock implements Clock {
  #now = 0;
  #timers: { at: number; callback: () => void }[] = [];

  now(): number {
    return this.#now;
  }

  after(milliseconds: number, callback: () => void): () => void {
    const timer = { at: this.#now + milliseconds, callback };
    this.#timers.push(timer);
    return () => {
      this.#timers = this.#timers.filter((other) => other !== timer);
    };
  }

  async advance(milliseconds: number): Promise<void> {
    const end = this.#now + milliseconds;
    for (;;) {
      await settle();
      const next = this.#timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
      if (next === undefined) break;
      this.#timers = this.#timers.filter((timer) => timer !== next);
      this.#now = next.at;
      next.callback();
    }
    this.#now = end;
  }
}

/** Requête en attente : le test décide de la réponse. */
export class FakeRequest {
  readonly key: ChapterKey;
  readonly signal: AbortSignal;
  readonly response: Promise<Response>;
  #resolve: (response: Response) => void = () => {};
  #reject: (error: unknown) => void = () => {};
  #body: ReadableStreamDefaultController<Uint8Array> | undefined;

  constructor(url: string, signal: AbortSignal) {
    this.key = url.replace("https://mp3.test/", "") as ChapterKey;
    this.signal = signal;
    this.response = new Promise((resolve, reject) => {
      this.#resolve = resolve;
      this.#reject = reject;
    });
  }

  respond(status: number, headers: Record<string, string> = {}): void {
    this.#resolve(new Response("erreur", { status, headers }));
  }

  send(bytes: number): void {
    if (this.#body === undefined) {
      const stream = new ReadableStream<Uint8Array>({ start: (controller) => void (this.#body = controller) });
      this.#resolve(new Response(stream));
    }
    this.#body?.enqueue(new Uint8Array(bytes).fill(this.key.charCodeAt(2)));
  }

  end(): void {
    this.#body?.close();
  }

  complete(bytes = SIZE): void {
    this.send(bytes);
    this.end();
  }

  /** Coupure, avant ou pendant la réponse. */
  cut(): void {
    this.#reject(new TypeError("Failed to fetch"));
    this.#body?.error(new TypeError("network error"));
  }
}

export class FakeServer {
  readonly requests: FakeRequest[] = [];

  readonly fetch = (url: string, init: RequestInit): Promise<Response> => {
    if (!init.signal) throw new Error("Requête sans signal");
    const request = new FakeRequest(url, init.signal);
    this.requests.push(request);
    return request.response;
  };

  get keys(): ChapterKey[] {
    return this.requests.map((request) => request.key);
  }

  /** Dernière requête reçue pour ce chapitre de Ruth. */
  chapter(chapter: number): FakeRequest {
    const request = this.requests.findLast(({ key }) => key === `8/${chapter}`);
    if (request === undefined) throw new Error(`Ruth ${chapter} n'a pas été demandé`);
    return request;
  }
}

class FakeLocks {
  #holder: Promise<unknown> = Promise.resolve();

  readonly request = ((_name: string, options: LockOptions, callback: () => Promise<unknown>) => {
    const held = this.#holder.then(() => {
      options.signal?.throwIfAborted();
      return callback();
    });
    this.#holder = held.catch(() => undefined);
    return held;
  }) as LockManager["request"];
}

class FakeHub {
  readonly #channels = new Set<Channel>();

  readonly open = (): Channel => {
    const channel: Channel = {
      onmessage: null,
      close: () => this.#channels.delete(channel),
      postMessage: (message) => {
        const data: unknown = structuredClone(message);
        for (const other of this.#channels) {
          if (other !== channel) setImmediate(() => other.onmessage?.({ data } as MessageEvent));
        }
      },
    };
    this.#channels.add(channel);
    return channel;
  };
}

export class FakeBrowser {
  readonly indexedDB = new IDBFactory();
  readonly server = new FakeServer();
  readonly clock = new FakeClock();
  readonly network = new EventTarget();
  readonly page = new EventTarget();
  readonly persistRequests: number[] = [];
  online = true;
  visible = true;
  readonly #locks = new FakeLocks();
  readonly #hub = new FakeHub();
  readonly #tabs: Offline[] = [];

  /** Ouvre un onglet, sans le démarrer. */
  open(overrides: Partial<OfflineDependencies> = {}): Offline {
    const tab = createOffline({
      catalog,
      audioUrl: ({ book, chapter }) => `https://mp3.test/${book}/${chapter}`,
      fetch: this.server.fetch,
      indexedDB: this.indexedDB,
      locks: this.#locks,
      storage: {
        estimate: () => Promise.resolve({ quota: 1_000, usage: 400 }),
        persisted: () => Promise.resolve(true),
        persist: () => {
          this.persistRequests.push(this.clock.now());
          return Promise.resolve(true);
        },
      },
      openChannel: this.#hub.open,
      isOnline: () => this.online,
      isVisible: () => this.visible,
      networkEvents: this.network,
      visibilityEvents: this.page,
      clock: this.clock,
      ...overrides,
    });
    this.#tabs.push(tab);
    return tab;
  }

  async start(overrides?: Partial<OfflineDependencies>): Promise<Offline> {
    const tab = this.open(overrides);
    await tab.downloads.start();
    await settle();
    return tab;
  }

  async setOnline(online: boolean): Promise<void> {
    this.online = online;
    this.network.dispatchEvent(new Event(online ? "online" : "offline"));
    await settle();
  }

  closeAll(): void {
    for (const tab of this.#tabs) tab.dispose();
  }
}

/** « ready », « queued », « downloading:40 », « failed:network » ou « - » pour chaque chapitre de Ruth. */
export function statuses({ downloads }: Offline, ...chapters: number[]): string[] {
  const snapshot = downloads.getSnapshot();
  return chapters.map((chapter) => {
    const download = snapshot.chapters.get(`8/${chapter}`);
    if (download === undefined) return "-";
    if (download.status === "downloading") return `downloading:${download.receivedBytes}`;
    return download.status === "failed" ? `failed:${download.reason}` : download.status;
  });
}
