import type { ChapterRef } from "./catalog";

export const PLAYBACK_RATES = [0.8, 1, 1.2, 1.5, 2] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

/** Minutes avant l'arrêt, ou arrêt à la fin du chapitre en cours. */
export type SleepTimer = 15 | 30 | 45 | 60 | "end-of-chapter";

export type PlayerError =
  /** Chapitre non enregistré, et appareil hors ligne. */
  | "offline"
  /** Fichier introuvable, illisible ou serveur en échec. */
  | "unavailable";

export interface PlayerSnapshot {
  readonly current: ChapterRef;
  readonly status: "idle" | "loading" | "playing" | "paused" | "error";
  /** Renseigné seulement quand `status` vaut « error ». */
  readonly error: PlayerError | null;
  readonly positionSeconds: number;
  /** Durée du catalogue, remplacée par celle du fichier une fois chargé. */
  readonly durationSeconds: number;
  readonly rate: PlaybackRate;
  readonly autoAdvance: boolean;
  /** Choix en cours, ou `null` sans minuterie. */
  readonly sleepTimer: SleepTimer | null;
  /** Heure d'arrêt en millisecondes (Date.now()), « end-of-chapter », ou `null`. */
  readonly sleepAt: number | "end-of-chapter" | null;
}

/**
 * Lecteur unique de l'application, implémenté par `src/player` (sous-projet 4).
 * Lit le MP3 enregistré s'il existe, sinon le réseau. Retient chapitre, position,
 * vitesse et enchaînement entre deux ouvertures.
 */
export interface Player {
  subscribe(listener: () => void): () => void;
  /** Même référence tant que rien n'a changé. */
  getSnapshot(): PlayerSnapshot;
  /**
   * Charge un chapitre et lance la lecture. À appeler directement dans le gestionnaire
   * du geste de l'utilisateur : Safari refuse sinon la lecture.
   * `atSeconds` : instant de départ, le début par défaut.
   */
  open(ref: ChapterRef, atSeconds?: number): void;
  /** Passe à un autre chapitre sans changer lecture ou pause, comme `next`. Sans effet sur le chapitre en cours. */
  goTo(ref: ChapterRef): void;
  play(): void;
  pause(): void;
  /** Ferme l'écoute : plus de son, ni source, ni minuterie. La position reste, et le titre donné au téléphone aussi. */
  stop(): void;
  /** Relance le chapitre en erreur, à la même position. */
  retry(): void;
  next(): void;
  previous(): void;
  seekTo(seconds: number): void;
  /** Décalage relatif : -15 ou +15 depuis l'interface. */
  skip(seconds: number): void;
  setRate(rate: PlaybackRate): void;
  setAutoAdvance(enabled: boolean): void;
  setSleepTimer(timer: SleepTimer | null): void;
}
