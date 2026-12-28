import type { ChapterKey, ChapterRef } from "./catalog";

export type DownloadFailure =
  /** Coupure ou serveur injoignable. Repris tout seul au retour du réseau. */
  | "network"
  /** Réponse HTTP en erreur (404, 500…). */
  | "server"
  /** Plus de place. Toute la file passe en pause. */
  | "storage-full"
  /** Taille reçue différente de celle du catalogue : rien n'est conservé. */
  | "corrupt"
  /** MP3 enregistré puis effacé ou rendu illisible par le navigateur. */
  | "missing"
  /** Reçu, mais refusé par le stockage pour une autre raison que la place. */
  | "unsaved";

/** L'absence d'état signifie « en ligne seulement ». */
export type ChapterDownload =
  | { readonly status: "queued" }
  | { readonly status: "downloading"; readonly receivedBytes: number }
  | { readonly status: "ready" }
  | { readonly status: "failed"; readonly reason: DownloadFailure };

export type PauseReason = "user" | "offline" | "storage-full";

/** Instantané immuable : une nouvelle référence à chaque changement, la même sinon. */
export interface DownloadsSnapshot {
  readonly chapters: ReadonlyMap<ChapterKey, ChapterDownload>;
  /** `null` quand la file peut avancer. */
  readonly paused: PauseReason | null;
}

export interface StorageStatus {
  /** Octets occupés par les MP3 de l'application. */
  readonly audioBytes: number;
  /** Estimation du navigateur ; `null` s'il ne la fournit pas. */
  readonly availableBytes: number | null;
  /** Vrai si le navigateur a promis de ne pas effacer les données de lui-même. */
  readonly persistent: boolean;
}

/** MP3 enregistrés sur l'appareil. Implémenté par `src/offline` (sous-projet 3). */
export interface AudioStore {
  /** `undefined` si le chapitre n'est pas enregistré. */
  get(ref: ChapterRef): Promise<Blob | undefined>;
}

/**
 * File de téléchargement, conservée entre deux ouvertures de l'application.
 * Un chapitre est écrit en une seule transaction : il est complet ou absent.
 * `subscribe` et `getSnapshot` se branchent sur `useSyncExternalStore`.
 */
export interface DownloadManager {
  /** Relit l'état enregistré et relance la file. À appeler une fois, avant le reste. */
  start(): Promise<void>;
  subscribe(listener: () => void): () => void;
  getSnapshot(): DownloadsSnapshot;
  /** Ajoute à la file, sans refaire les chapitres prêts ou déjà en file. Relance les échecs. */
  enqueue(refs: readonly ChapterRef[]): Promise<void>;
  /** Retire de la file. Les chapitres déjà prêts sont gardés. */
  cancel(refs: readonly ChapterRef[]): Promise<void>;
  /** Supprime les MP3 enregistrés, et annule ceux qui sont en cours. */
  remove(refs: readonly ChapterRef[]): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  storage(): Promise<StorageStatus>;
}
