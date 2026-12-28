import type { AudioStore, DownloadManager } from "../types";
import { createAudioStore } from "./audioStore";
import { Database } from "./database";
import { QueueManager } from "./downloadManager";
import { browserDependencies, type OfflineDependencies } from "./environment";

export type { Channel, Clock, OfflineDependencies } from "./environment";

export interface Offline {
  readonly downloads: DownloadManager;
  readonly audio: AudioStore;
  /** Arrête les téléchargements et rend le verrou, sans rien effacer. */
  dispose(): void;
}

/** File de téléchargement et MP3 enregistrés, sur une même base. À créer une fois par page. */
export function createOffline(overrides: Partial<OfflineDependencies> = {}): Offline {
  const deps = { ...browserDependencies(), ...overrides };
  const db = new Database(deps.indexedDB);
  const downloads = new QueueManager(db, deps);
  return {
    downloads,
    audio: createAudioStore(db, deps.catalog, downloads.reportMissing),
    dispose() {
      downloads.dispose();
      db.close();
    },
  };
}
