import type { DownloadFailure, PauseReason, PlayerError, PlaybackRate } from "../types";

const NBSP = "\u00a0";

function decimal(value: number, digits: number): string {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: digits }).replace(/\u202f/g, NBSP);
}

/** « 712 Ko », « 19,8 Mo », « 1,52 Go ». Unités décimales, comme les réglages des téléphones. */
export function formatBytes(bytes: number): string {
  if (bytes >= 999_500_000) return `${decimal(bytes / 1e9, 2)}${NBSP}Go`;
  if (bytes >= 99_950_000) return `${decimal(bytes / 1e6, 0)}${NBSP}Mo`;
  if (bytes >= 999_500) return `${decimal(bytes / 1e6, 1)}${NBSP}Mo`;
  return `${decimal(bytes / 1e3, 0)}${NBSP}Ko`;
}

/** « 1 189 ». */
export function formatCount(value: number): string {
  return decimal(value, 0);
}

/** « 1 chapitre », « 21 chapitres ». */
export function plural(count: number, word: string): string {
  return `${formatCount(count)}${NBSP}${word}${count > 1 ? "s" : ""}`;
}

/** « 4:07 », « 1:02:03 ». */
export function formatTime(seconds: number | null): string {
  if (seconds === null) return "–:––";
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const rest = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

/** « 13 min », « 1 h 05 ». Au moins une minute. */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes}${NBSP}min`;
  return `${Math.floor(minutes / 60)}${NBSP}h${NBSP}${String(minutes % 60).padStart(2, "0")}`;
}

/** Durée lue par un lecteur d'écran : « 4 minutes 7 secondes ». */
export function speakTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const parts = [
    [Math.floor(s / 3600), "heure"],
    [Math.floor(s / 60) % 60, "minute"],
    [s % 60, "seconde"],
  ] as const;
  const text = parts.filter(([n]) => n > 0).map(([n, word]) => plural(n, word));
  return text.length > 0 ? text.join(" ") : "0 seconde";
}

/** « Il reste 3 min ». `null` si la durée n'est pas connue. */
export function formatRemaining(position: number, duration: number | null, rate: PlaybackRate = 1): string | null {
  if (duration === null) return null;
  const left = Math.max(0, duration - position) / rate;
  return left < 60 ? `Il reste moins d’une minute` : `Il reste ${Math.round(left / 60)}${NBSP}min`;
}

export function formatRate(rate: PlaybackRate): string {
  return `${decimal(rate, 1)}×`;
}

export const FAILURE_TEXT: Readonly<Record<DownloadFailure, string>> = {
  network: "La connexion a été coupée. L’application réessaie toutes les minutes tant qu’elle est ouverte.",
  server: "Ce livre n’a pas pu être téléchargé. Réessayez dans quelques minutes.",
  "storage-full": "Il n’y a plus de place sur cet appareil. Supprimez un livre, puis réessayez.",
  corrupt: "Un chapitre est arrivé incomplet. Réessayez.",
  unsaved: "Cet appareil n’a pas pu enregistrer le livre. Réessayez, ou fermez puis rouvrez l’application.",
  missing: "Le navigateur a effacé des chapitres de ce livre. Touchez Réessayer pour les télécharger à nouveau.",
};

export const PAUSE_TEXT: Readonly<Record<PauseReason, string>> = {
  user: "En pause",
  offline: "En pause, reprise au retour de la connexion",
  "storage-full": "En pause, plus de place",
};

export const PLAYER_ERROR_TEXT: Readonly<Record<PlayerError, { title: string; text: string }>> = {
  offline: {
    title: "Ce chapitre n’est pas sur cet appareil",
    text: "Reconnectez-vous pour l’écouter, ou choisissez un livre téléchargé.",
  },
  unavailable: {
    title: "Ce chapitre ne se lance pas",
    text: "Vérifiez votre connexion, puis réessayez.",
  },
};
