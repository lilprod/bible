import type { ChapterKey, DownloadFailure } from "../types";

const DATABASE_NAME = "bible-audio";
/** À augmenter avec une nouvelle étape dans `upgrade`, jamais en modifiant une étape publiée. */
const SCHEMA_VERSION = 1;

/** MP3 : un Blob par chapitre. Ses valeurs ne sont lues que par `readAudio`. */
const AUDIO = "audio";
/** Taille de chaque MP3, écrite avec lui : donne l'état sans ouvrir les Blobs. */
const FILES = "files";
const QUEUE = "queue";
const SETTINGS = "settings";
const PAUSE = "pause";
const ALL_STORES = [AUDIO, FILES, QUEUE, SETTINGS];

interface QueueRecord {
  readonly order: number;
  /** Absent tant que le chapitre attend ou se télécharge. */
  readonly failure?: DownloadFailure;
}

export interface QueueItem extends QueueRecord {
  readonly key: ChapterKey;
}

/** Pauses conservées entre deux ouvertures. La pause « offline » n'en fait pas partie. */
export interface StoredPause {
  readonly user: boolean;
  readonly storageFull: boolean;
}

export interface StoredState {
  /** Taille en octets des MP3 présents. */
  readonly files: ReadonlyMap<ChapterKey, number>;
  /** Chapitres en attente ou en échec, dans l'ordre d'ajout. */
  readonly queue: readonly QueueItem[];
  readonly pause: StoredPause;
}

const NOT_PAUSED: StoredPause = { user: false, storageFull: false };

export function hasErrorName(error: unknown, ...names: string[]): boolean {
  return typeof error === "object" && error !== null && "name" in error && names.includes(String(error.name));
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  const promise = new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  // Si une demande voisine lève une exception, plus personne n'attend celle-ci : la transaction suffit.
  promise.catch(() => undefined);
  return promise;
}

function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    for (const name of ALL_STORES) db.createObjectStore(name);
  }
}

async function readKeys(store: IDBObjectStore): Promise<ChapterKey[]> {
  return (await result(store.getAllKeys())) as ChapterKey[];
}

async function readQueue(tx: IDBTransaction): Promise<QueueItem[]> {
  const store = tx.objectStore(QUEUE);
  const [keys, records] = await Promise.all([readKeys(store), result<QueueRecord[]>(store.getAll())]);
  return records
    .flatMap((record, index) => {
      const key = keys[index];
      return key === undefined ? [] : [{ ...record, key }];
    })
    .sort((a, b) => a.order - b.order);
}

/** Tailles enregistrées, séparées selon que le MP3 est toujours là ou non. */
async function readFiles(tx: IDBTransaction) {
  const store = tx.objectStore(FILES);
  const [audioKeys, keys, sizes] = await Promise.all([
    readKeys(tx.objectStore(AUDIO)),
    readKeys(store),
    result<number[]>(store.getAll()),
  ]);
  const audio = new Set(audioKeys);
  const files = new Map<ChapterKey, number>();
  const missing: ChapterKey[] = [];
  keys.forEach((key, index) => {
    if (audio.delete(key)) files.set(key, sizes[index] ?? 0);
    else missing.push(key);
  });
  return { files, missing, orphans: [...audio] };
}

function nextOrder(queue: readonly QueueItem[]): number {
  return (queue.at(-1)?.order ?? 0) + 1;
}

/** Oublie des MP3 disparus et les laisse en échec, pour que l'interface propose de les reprendre. */
async function failMissing(tx: IDBTransaction, keys: readonly ChapterKey[]): Promise<void> {
  if (keys.length === 0) return;
  let order = nextOrder(await readQueue(tx));
  for (const key of keys) {
    tx.objectStore(AUDIO).delete(key);
    tx.objectStore(FILES).delete(key);
    tx.objectStore(QUEUE).put({ order: order++, failure: "corrupt" } satisfies QueueRecord, key);
  }
}

/**
 * Accès à IndexedDB. Chaque méthode est une seule transaction, et sa promesse n'aboutit
 * qu'une fois cette transaction terminée : tout est écrit, ou rien.
 */
export class Database {
  readonly #factory: IDBFactory | undefined;
  #opening: Promise<IDBDatabase> | undefined;

  constructor(factory: IDBFactory | undefined) {
    this.#factory = factory;
  }

  #open(): Promise<IDBDatabase> {
    if (this.#opening !== undefined) return this.#opening;
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      if (this.#factory === undefined) throw new Error("IndexedDB n'est pas disponible");
      const request = this.#factory.open(DATABASE_NAME, SCHEMA_VERSION);
      request.onupgradeneeded = (event) => upgrade(request.result, event.oldVersion);
      // Pas d'action sur `blocked` : l'ouverture aboutit d'elle-même quand les autres onglets
      // ferment leur connexion, ce que fait `onversionchange` ci-dessous.
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const forget = () => {
          if (this.#opening === opening) this.#opening = undefined;
        };
        // Fermée par le navigateur (iOS, données effacées) : la prochaine opération rouvrira.
        db.onclose = forget;
        // Un autre onglet installe une version plus récente : lui laisser la place.
        db.onversionchange = () => {
          forget();
          db.close();
        };
        resolve(db);
      };
    });
    this.#opening = opening;
    opening.catch(() => {
      if (this.#opening === opening) this.#opening = undefined;
    });
    return opening;
  }

  async #run<T>(stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    for (let retried = false; ; retried = true) {
      const opening = this.#open();
      const db = await opening;
      try {
        return await transact(db, stores, mode, work);
      } catch (error) {
        const lost = this.#opening !== opening || hasErrorName(error, "InvalidStateError", "UnknownError");
        // Sans risque à refaire : la transaction interrompue n'a rien écrit.
        if (retried || !lost) throw error;
        if (this.#opening === opening) {
          this.#opening = undefined;
          db.close();
        }
      }
    }
  }

  close(): void {
    this.#opening?.then((db) => db.close()).catch(() => undefined);
    this.#opening = undefined;
  }

  read(): Promise<StoredState> {
    return this.#run(ALL_STORES, "readonly", async (tx) => {
      const [{ files }, queue, pause] = await Promise.all([
        readFiles(tx),
        readQueue(tx),
        result<StoredPause | undefined>(tx.objectStore(SETTINGS).get(PAUSE)),
      ]);
      return { files, queue, pause: pause ?? NOT_PAUSED };
    });
  }

  /** Au démarrage : repère les MP3 effacés par le navigateur. */
  reconcile(): Promise<void> {
    return this.#run([AUDIO, FILES, QUEUE], "readwrite", async (tx) => {
      const { missing, orphans } = await readFiles(tx);
      for (const key of orphans) tx.objectStore(AUDIO).delete(key);
      await failMissing(tx, missing);
    });
  }

  markMissing(key: ChapterKey): Promise<void> {
    return this.#run([AUDIO, FILES, QUEUE], "readwrite", async (tx) => {
      // Supprimé par l'utilisateur entre-temps : ce n'est pas une disparition.
      if ((await result(tx.objectStore(FILES).getKey(key))) !== undefined) await failMissing(tx, [key]);
    });
  }

  enqueue(keys: readonly ChapterKey[]): Promise<void> {
    return this.#run([AUDIO, QUEUE], "readwrite", async (tx) => {
      const [ready, queue] = await Promise.all([readKeys(tx.objectStore(AUDIO)), readQueue(tx)]);
      const known = new Set(ready);
      for (const item of queue) if (item.failure === undefined) known.add(item.key);
      let order = nextOrder(queue);
      for (const key of keys) {
        if (known.has(key)) continue;
        known.add(key);
        tx.objectStore(QUEUE).put({ order: order++ } satisfies QueueRecord, key);
      }
    });
  }

  /** Remet en file, à leur place, les chapitres arrêtés par une coupure. */
  requeueNetworkFailures(): Promise<void> {
    return this.#run([QUEUE], "readwrite", async (tx) => {
      for (const { key, order, failure } of await readQueue(tx)) {
        if (failure === "network") tx.objectStore(QUEUE).put({ order } satisfies QueueRecord, key);
      }
    });
  }

  /** N'écrit rien si le chapitre a quitté la file entre-temps (annulé ou supprimé). */
  save(key: ChapterKey, blob: Blob): Promise<void> {
    return this.#run([AUDIO, FILES, QUEUE], "readwrite", async (tx) => {
      const queue = tx.objectStore(QUEUE);
      if ((await result(queue.get(key))) === undefined) return;
      await Promise.all([
        result(tx.objectStore(AUDIO).put(blob, key)),
        result(tx.objectStore(FILES).put(blob.size, key)),
        result(queue.delete(key)),
      ]);
    });
  }

  fail(key: ChapterKey, failure: DownloadFailure): Promise<void> {
    return this.#run([QUEUE], "readwrite", async (tx) => {
      const queue = tx.objectStore(QUEUE);
      const record = await result<QueueRecord | undefined>(queue.get(key));
      if (record !== undefined) queue.put({ order: record.order, failure } satisfies QueueRecord, key);
    });
  }

  /** Efface MP3 et place dans la file. `freeSpace` lève aussi la pause « storage-full ». */
  remove(keys: readonly ChapterKey[], freeSpace: boolean): Promise<void> {
    return this.#run(ALL_STORES, "readwrite", async (tx) => {
      for (const key of keys) {
        for (const store of [AUDIO, FILES, QUEUE]) tx.objectStore(store).delete(key);
      }
      if (freeSpace) await patchPause(tx, { storageFull: false });
    });
  }

  setPause(patch: Partial<StoredPause>): Promise<void> {
    return this.#run([SETTINGS], "readwrite", (tx) => patchPause(tx, patch));
  }

  /** MP3 et taille notée à l'écriture, pour vérifier qu'il est intact. */
  readAudio(key: ChapterKey): Promise<{ blob: Blob | undefined; size: number | undefined }> {
    return this.#run([AUDIO, FILES], "readonly", async (tx) => {
      const [blob, size] = await Promise.all([
        result<Blob | undefined>(tx.objectStore(AUDIO).get(key)),
        result<number | undefined>(tx.objectStore(FILES).get(key)),
      ]);
      return { blob, size };
    });
  }
}

async function patchPause(tx: IDBTransaction, patch: Partial<StoredPause>): Promise<void> {
  const store = tx.objectStore(SETTINGS);
  const current = (await result<StoredPause | undefined>(store.get(PAUSE))) ?? NOT_PAUSED;
  await result(store.put({ ...current, ...patch }, PAUSE));
}

async function transact<T>(
  db: IDBDatabase,
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const tx = db.transaction(stores, mode);
  const finished = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new DOMException("Transaction interrompue", "AbortError"));
  });
  // Évite un rejet non traité quand `work` échoue avant.
  finished.catch(() => undefined);
  let value: T;
  try {
    value = await work(tx);
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // Déjà interrompue.
    }
    throw tx.error ?? error;
  }
  await finished;
  return value;
}
