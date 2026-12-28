import type { DownloadFailure } from "../types";
import type { Clock } from "./environment";

/** Attente avant chaque nouvelle tentative : quatre essais en tout. */
const RETRY_DELAYS = [1_000, 4_000, 15_000];
/** Au-delà, mieux vaut annoncer l'échec que bloquer la file. */
const MAX_RETRY_AFTER = 5 * 60_000;
/** Sans aucun octet reçu pendant ce temps, la connexion est considérée comme coupée. */
const STALL_TIMEOUT = 30_000;

export class DownloadError extends Error {
  readonly reason: DownloadFailure;
  readonly retryable: boolean;
  readonly retryAfter: number;

  constructor(reason: DownloadFailure, message: string, retryable = false, retryAfter = 0) {
    super(message);
    this.name = "DownloadError";
    this.reason = reason;
    this.retryable = retryable;
    this.retryAfter = retryAfter;
  }
}

export interface ChapterRequest {
  readonly url: string;
  readonly expectedBytes: number;
  readonly signal: AbortSignal;
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  readonly clock: Clock;
  readonly isOnline: () => boolean;
  readonly onProgress: (receivedBytes: number) => void;
}

/** Télécharge un MP3 complet, avec de nouvelles tentatives. Rejette dès que `signal` est interrompu. */
export async function fetchChapter(request: ChapterRequest): Promise<Blob> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetchOnce(request);
    } catch (error) {
      request.signal.throwIfAborted();
      const delay = RETRY_DELAYS[attempt];
      if (!(error instanceof DownloadError) || !error.retryable || delay === undefined) throw error;
      if (error.retryAfter > MAX_RETRY_AFTER) throw error;
      // Appareil hors ligne : inutile d'insister, la file attendra le retour du réseau.
      if (error.reason === "network" && !request.isOnline()) throw error;
      request.onProgress(0);
      await sleep(Math.max(delay, error.retryAfter), request);
    }
  }
}

async function fetchOnce({ url, expectedBytes, signal, fetch, clock, onProgress }: ChapterRequest): Promise<Blob> {
  signal.throwIfAborted();
  const controller = new AbortController();
  const interrupted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
  });
  interrupted.catch(() => undefined);
  const stop = () => controller.abort(signal.reason);
  signal.addEventListener("abort", stop, { once: true });

  let cancelStall = () => {};
  const watchStall = () => {
    cancelStall();
    cancelStall = clock.after(STALL_TIMEOUT, () => controller.abort(new Error("Connexion inactive")));
  };

  try {
    watchStall();
    // Sans cache HTTP : sinon chaque MP3 occuperait deux fois sa place, et une réponse sans CORS
    // gardée par le lecteur <audio> pourrait être resservie ici.
    const response = await Promise.race([fetch(url, { signal: controller.signal, cache: "no-store" }), interrupted]);
    if (!response.ok) throw serverError(response);
    if (response.body === null) throw new DownloadError("corrupt", "Réponse vide");

    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), interrupted]);
      if (done) break;
      watchStall();
      chunks.push(value);
      received += value.byteLength;
      if (received > expectedBytes) break;
      onProgress(received);
    }
    if (received !== expectedBytes) {
      throw new DownloadError("corrupt", `${received} octets reçus au lieu de ${expectedBytes}`);
    }
    return new Blob(chunks, { type: "audio/mpeg" });
  } catch (error) {
    if (error instanceof DownloadError) throw error;
    throw new DownloadError("network", String(error), true);
  } finally {
    cancelStall();
    signal.removeEventListener("abort", stop);
    // Libère la connexion quand la réponse n'a pas été lue jusqu'au bout. Sans effet sinon.
    controller.abort();
  }

  function serverError(response: Response): DownloadError {
    const retryable = response.status === 429 || response.status >= 500;
    return new DownloadError("server", `HTTP ${response.status}`, retryable, retryAfter(response));
  }
}

/** Délai demandé par le serveur, en millisecondes ; 0 s'il n'en donne pas (ou si CORS le masque). */
function retryAfter(response: Response): number {
  const value = response.headers.get("Retry-After");
  if (value === null) return 0;
  const seconds = Number(value);
  // Une date est comparée à l'heure réelle, seule référence partagée avec le serveur.
  const delay = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(value) - Date.now();
  return Number.isNaN(delay) ? 0 : Math.max(0, delay);
}

function sleep(milliseconds: number, { clock, signal }: ChapterRequest): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      cancel();
      reject(signal.reason);
    };
    const cancel = clock.after(milliseconds, () => {
      signal.removeEventListener("abort", stop);
      resolve();
    });
    signal.addEventListener("abort", stop, { once: true });
  });
}
