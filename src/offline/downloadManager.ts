import type {
  ChapterDownload,
  ChapterKey,
  ChapterRef,
  DownloadManager,
  DownloadsSnapshot,
  PauseReason,
  StorageStatus,
} from "../types";
import { hasErrorName, type Database, type StoredState } from "./database";
import type { Channel, OfflineDependencies } from "./environment";
import { DownloadError, fetchChapter } from "./fetchChapter";

const MAX_CONCURRENT = 2;
const PROGRESS_INTERVAL = 250;
/** Nouvel essai après une coupure que l'appareil n'a pas vue : Wi-Fi sans internet, par exemple. */
const NETWORK_RETRY_DELAY = 60_000;
/** Nom du verrou et du canal partagés par les onglets. */
const SHARED_NAME = "bible-audio-downloads";

type Message =
  /** La base a changé. `resumed` : l'utilisateur vient de demander la reprise. */
  | { readonly type: "changed"; readonly resumed: boolean }
  /** Chapitres en cours dans l'onglet qui fait avancer la file. */
  | { readonly type: "progress"; readonly active: ReadonlyArray<readonly [ChapterKey, number]> }
  /** Un onglet s'ouvre et demande où en est la file. */
  | { readonly type: "hello" };

interface Job {
  readonly controller: AbortController;
  receivedBytes: number;
}

const EMPTY_STATE: StoredState = { files: new Map(), queue: [], pause: { user: false, storageFull: false } };

/**
 * La base fait foi : chaque commande y écrit, puis relit l'état. Les onglets restent ainsi
 * d'accord, et un seul (celui qui tient le verrou) télécharge.
 */
export class QueueManager implements DownloadManager {
  readonly #db: Database;
  readonly #deps: OfflineDependencies;
  readonly #listeners = new Set<() => void>();
  readonly #disposal = new AbortController();
  readonly #jobs = new Map<ChapterKey, Job>();

  #snapshot: DownloadsSnapshot = { chapters: new Map(), paused: null };
  #state = EMPTY_STATE;
  #lastRead = 0;
  #appliedRead = 0;
  #remoteJobs: ReadonlyMap<ChapterKey, number> = new Map();
  #channel: Channel | undefined;
  #starting: Promise<void> | undefined;
  #persistRequested = false;

  #leader = false;
  #offline = false;
  /** Stockage si plein que la pause elle-même n'a pas pu être enregistrée. */
  #storageFullUnsaved = false;
  /** La base ne répond plus : ne pas retélécharger en boucle ce qu'on ne peut pas écrire. */
  #halted = false;

  /** Le stockage refuse les MP3 : la file attend un nouvel essai de l'utilisateur, et le dit. */
  #unsaved = false;

  #cancelRetry: (() => void) | undefined;
  #lastPublish = -Infinity;
  #cancelPublish: (() => void) | undefined;

  constructor(db: Database, deps: OfflineDependencies) {
    this.#db = db;
    this.#deps = deps;
  }

  // Fonctions fléchées : `useSyncExternalStore` les appelle sans leur objet.
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly getSnapshot = (): DownloadsSnapshot => this.#snapshot;

  readonly start = (): Promise<void> => {
    if (this.#starting === undefined) {
      const starting = this.#start();
      this.#starting = starting;
      starting.catch(() => {
        this.#starting = undefined;
      });
    }
    return this.#starting;
  };

  readonly enqueue = async (refs: readonly ChapterRef[]): Promise<void> => {
    const keys = this.#keysOf(refs);
    if (keys.length === 0) return;
    this.#requestPersistence();
    await this.#command(() => this.#db.enqueue(keys));
  };

  readonly cancel = async (refs: readonly ChapterRef[]): Promise<void> => {
    await this.#command(() => {
      // Un chapitre affiché « en cours » a pu finir à l'instant : l'annulation l'emporte.
      const keys = this.#keysOf(refs).filter((key) => !this.#state.files.has(key));
      return this.#db.remove(keys, false);
    });
  };

  readonly remove = async (refs: readonly ChapterRef[]): Promise<void> => {
    const keys = this.#keysOf(refs);
    if (keys.length === 0) return;
    await this.#command(async () => {
      await this.#db.remove(keys, true);
      this.#storageFullUnsaved = false;
    });
  };

  readonly pause = (): Promise<void> => this.#command(() => this.#db.setPause({ user: true }));

  readonly resume = (): Promise<void> =>
    this.#command(async () => {
      await this.#db.setPause({ user: false, storageFull: false });
      this.#storageFullUnsaved = false;
      // `navigator.onLine` se trompe parfois : une demande explicite vaut un essai.
      this.#offline = false;
    }, true);

  readonly storage = async (): Promise<StorageStatus> => {
    const { files } = await this.#db.read();
    let audioBytes = 0;
    for (const size of files.values()) audioBytes += size;
    const [estimate, persistent] = await Promise.all([
      attempt(() => this.#deps.storage?.estimate()),
      attempt(() => this.#deps.storage?.persisted()),
    ]);
    const availableBytes =
      estimate?.quota === undefined || estimate.usage === undefined ? null : Math.max(0, estimate.quota - estimate.usage);
    return { audioBytes, availableBytes, persistent: persistent ?? false };
  };

  /** Le lecteur a trouvé un MP3 effacé ou illisible. */
  readonly reportMissing = (key: ChapterKey): void => {
    this.#command(() => this.#db.markMissing(key)).catch(() => undefined);
  };

  /** Arrête tout sans rien effacer, comme une fermeture de l'onglet. */
  readonly dispose = (): void => {
    if (this.#disposal.signal.aborted) return;
    this.#disposal.abort();
    for (const job of this.#jobs.values()) job.controller.abort();
    this.#cancelPublish?.();
    this.#cancelRetry?.();
    this.#channel?.close();
    this.#listeners.clear();
  };

  get #disposed(): boolean {
    return this.#disposal.signal.aborted;
  }

  async #start(): Promise<void> {
    const { networkEvents, visibilityEvents, isOnline, isVisible, openChannel } = this.#deps;
    await this.#db.reconcile();
    await this.#db.requeueNetworkFailures();
    this.#offline = !isOnline();
    await this.#refresh();
    if (this.#disposed) return;

    const options = { signal: this.#disposal.signal };
    networkEvents.addEventListener("online", () => void this.#recover(), options);
    networkEvents.addEventListener(
      "offline",
      () => {
        this.#offline = true;
        this.#update();
      },
      options,
    );
    visibilityEvents.addEventListener(
      "visibilitychange",
      () => {
        if (isVisible() && isOnline()) void this.#recover();
      },
      options,
    );

    this.#channel = openChannel(SHARED_NAME);
    if (this.#channel !== undefined) this.#channel.onmessage = ({ data }) => this.#receive(data as Message);
    this.#post({ type: "hello" });
    this.#requestLeadership();
  }

  /** Sans verrou disponible, chaque onglet télécharge : du réseau en double, mais rien d'incohérent. */
  #requestLeadership(): void {
    const { locks } = this.#deps;
    const { signal } = this.#disposal;
    const lead = () => {
      if (this.#disposed) return;
      this.#leader = true;
      this.#remoteJobs = new Map();
      // Efface chez les autres onglets la progression laissée par le précédent.
      this.#postProgress();
      void this.#wake();
    };
    if (locks === undefined) {
      lead();
      return;
    }
    locks
      .request(SHARED_NAME, { signal }, () => {
        lead();
        // Tenu jusqu'à la fermeture de l'onglet.
        return new Promise<void>((resolve) => {
          if (signal.aborted) resolve();
          else signal.addEventListener("abort", () => resolve(), { once: true });
        });
      })
      .catch(lead);
  }

  #receive(message: Message): void {
    if (this.#disposed) return;
    if (message.type === "changed") {
      this.#storageFullUnsaved = false;
      this.#unsaved = false;
      if (message.resumed) this.#offline = false;
      void this.#wake();
    } else if (message.type === "hello") {
      if (this.#leader) this.#postProgress();
    } else if (!this.#leader) {
      this.#remoteJobs = new Map(message.active);
      this.#update();
    }
  }

  #post(message: Message): void {
    if (!this.#disposed) this.#channel?.postMessage(message);
  }

  #postProgress(): void {
    const active: [ChapterKey, number][] = [];
    for (const [key, job] of this.#jobs) {
      if (!job.controller.signal.aborted) active.push([key, job.receivedBytes]);
    }
    this.#post({ type: "progress", active });
  }

  /** Écrit un changement demandé par l'utilisateur, prévient les autres onglets et relance la file. */
  async #command(change: () => Promise<void>, resumed = false): Promise<void> {
    await this.start();
    try {
      await change();
    } catch (error) {
      if (hasErrorName(error, "QuotaExceededError")) await this.#pauseForStorage();
      throw error;
    }
    this.#halted = false;
    this.#unsaved = false;
    this.#post({ type: "changed", resumed });
    await this.#refresh();
    this.#pump();
  }

  /** Relit la base après un changement venu d'ailleurs. */
  async #wake(): Promise<void> {
    this.#halted = false;
    try {
      await this.#refresh();
    } catch {
      this.#halted = true;
    }
    this.#pump();
  }

  /** Retour du réseau ou au premier plan : reprend ce qu'une coupure avait arrêté. */
  async #recover(): Promise<void> {
    this.#offline = false;
    try {
      if (this.#state.queue.some((item) => item.failure === "network")) {
        await this.#db.requeueNetworkFailures();
        this.#post({ type: "changed", resumed: false });
      }
    } catch {
      // `#wake` relit la base et constate la panne si elle dure.
    }
    await this.#wake();
  }

  async #refresh(): Promise<void> {
    this.#lastRead += 1;
    const read = this.#lastRead;
    const state = await this.#db.read();
    // Une lecture lancée plus tard a déjà donné un état plus récent.
    if (read < this.#appliedRead || this.#disposed) return;
    this.#appliedRead = read;
    this.#state = state;
    this.#update();
  }

  /** Arrête les téléchargements qui n'ont plus lieu d'être, puis publie. */
  #update(): void {
    const wanted = new Set(this.#pauseReason() === null ? this.#state.queue.map((item) => item.key) : []);
    for (const [key, job] of this.#jobs) {
      if (!wanted.has(key)) job.controller.abort();
    }
    this.#publish();
  }

  #pauseReason(): PauseReason | null {
    if (this.#state.pause.user) return "user";
    if (this.#state.pause.storageFull || this.#storageFullUnsaved) return "storage-full";
    return this.#offline ? "offline" : null;
  }

  /** Tant que l'application est ouverte, les échecs du réseau sont retentés. */
  #retryLater(): void {
    if (this.#cancelRetry !== undefined || !this.#state.queue.some((item) => item.failure === "network")) return;
    this.#cancelRetry = this.#deps.clock.after(NETWORK_RETRY_DELAY, () => {
      this.#cancelRetry = undefined;
      if (this.#pauseReason() === null) void this.#recover();
    });
  }

  #pump(): void {
    if (this.#leader && !this.#disposed) this.#retryLater();
    if (!this.#leader || this.#halted || this.#unsaved || this.#disposed || this.#pauseReason() !== null) return;
    for (const { key, failure } of this.#state.queue) {
      if (this.#jobs.size >= MAX_CONCURRENT) break;
      if (failure !== undefined || this.#jobs.has(key)) continue;
      const ref = this.#deps.catalog.parseKey(key);
      if (ref !== undefined) void this.#download(key, ref);
    }
    this.#publish();
  }

  async #download(key: ChapterKey, ref: ChapterRef): Promise<void> {
    const { audioUrl, catalog, clock, fetch, isOnline } = this.#deps;
    const job: Job = { controller: new AbortController(), receivedBytes: 0 };
    const { signal } = job.controller;
    this.#jobs.set(key, job);
    try {
      const blob = await fetchChapter({
        url: audioUrl(ref),
        expectedBytes: catalog.sizeOf(ref),
        signal,
        fetch,
        clock,
        isOnline,
        onProgress: (receivedBytes) => {
          job.receivedBytes = receivedBytes;
          this.#publishSoon();
        },
      });
      signal.throwIfAborted();
      await this.#db.save(key, blob);
      this.#post({ type: "changed", resumed: false });
    } catch (error) {
      if (!signal.aborted) await this.#handleFailure(key, error);
    }
    if (this.#disposed) return;
    try {
      await this.#refresh();
    } catch {
      this.#halted = true;
    }
    // Après la relecture : sinon le chapitre fini semblerait encore à télécharger.
    this.#jobs.delete(key);
    this.#pump();
    this.#publish();
  }

  async #handleFailure(key: ChapterKey, error: unknown): Promise<void> {
    if (hasErrorName(error, "QuotaExceededError")) {
      await this.#pauseForStorage();
    } else if (!(error instanceof DownloadError)) {
      this.#unsaved = true;
    } else if (error.reason === "network" && !this.#deps.isOnline()) {
      this.#offline = true;
      this.#update();
    } else {
      try {
        await this.#db.fail(key, error.reason);
        this.#post({ type: "changed", resumed: false });
      } catch {
        this.#unsaved = true;
      }
    }
  }

  async #pauseForStorage(): Promise<void> {
    try {
      await this.#db.setPause({ storageFull: true });
      this.#post({ type: "changed", resumed: false });
      await this.#refresh();
    } catch {
      this.#storageFullUnsaved = true;
      this.#update();
    }
  }

  #publishSoon(): void {
    if (this.#cancelPublish !== undefined || this.#disposed) return;
    const { clock } = this.#deps;
    const wait = Math.max(0, this.#lastPublish + PROGRESS_INTERVAL - clock.now());
    this.#cancelPublish = clock.after(wait, () => this.#publish());
  }

  #publish(): void {
    this.#cancelPublish?.();
    this.#cancelPublish = undefined;
    if (this.#disposed) return;
    const next = this.#buildSnapshot();
    if (next === this.#snapshot) return;
    this.#snapshot = next;
    this.#lastPublish = this.#deps.clock.now();
    if (this.#leader) this.#postProgress();
    for (const listener of [...this.#listeners]) listener();
  }

  /** Renvoie l'instantané actuel si rien n'a changé. */
  #buildSnapshot(): DownloadsSnapshot {
    const previous = this.#snapshot.chapters;
    const chapters = new Map<ChapterKey, ChapterDownload>();
    let changed = false;
    const add = (key: ChapterKey, download: ChapterDownload) => {
      const before = previous.get(key);
      const same = before !== undefined && isSame(before, download);
      changed ||= !same;
      chapters.set(key, same ? before : download);
    };
    for (const key of this.#state.files.keys()) add(key, { status: "ready" });
    for (const { key, failure } of this.#state.queue) {
      const receivedBytes = this.#receivedBytes(key);
      if (failure !== undefined) add(key, { status: "failed", reason: failure });
      else if (this.#unsaved) add(key, { status: "failed", reason: "unsaved" });
      else if (receivedBytes !== undefined) add(key, { status: "downloading", receivedBytes });
      else add(key, { status: "queued" });
    }
    const paused = this.#pauseReason();
    if (!changed && chapters.size === previous.size && paused === this.#snapshot.paused) return this.#snapshot;
    return { chapters, paused };
  }

  /** `undefined` si le chapitre n'est pas en cours, ici ou dans un autre onglet. */
  #receivedBytes(key: ChapterKey): number | undefined {
    const job = this.#jobs.get(key);
    if (job !== undefined) return job.controller.signal.aborted ? undefined : job.receivedBytes;
    return this.#pauseReason() === null ? this.#remoteJobs.get(key) : undefined;
  }

  #keysOf(refs: readonly ChapterRef[]): ChapterKey[] {
    const { catalog } = this.#deps;
    return refs.filter((ref) => catalog.isValid(ref)).map((ref) => catalog.toKey(ref));
  }

  /** Demande une seule fois au navigateur de ne pas effacer les MP3, sans attendre la réponse. */
  #requestPersistence(): void {
    if (this.#persistRequested) return;
    this.#persistRequested = true;
    void attempt(() => this.#deps.storage?.persist());
  }
}

function isSame(a: ChapterDownload, b: ChapterDownload): boolean {
  if (a.status === "downloading") return b.status === "downloading" && a.receivedBytes === b.receivedBytes;
  if (a.status === "failed") return b.status === "failed" && a.reason === b.reason;
  return a.status === b.status;
}

/** Information facultative : `undefined` si le navigateur la refuse. */
async function attempt<T>(ask: () => Promise<T> | undefined): Promise<T | undefined> {
  try {
    return await ask();
  } catch {
    return undefined;
  }
}
