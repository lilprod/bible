import type { ChapterRef } from "../types";

/** Hébergement des MP3 (Cloudflare R2). Remplaçable par VITE_AUDIO_BASE_URL. */
const DEFAULT_BASE_URL = "https://pub-70d9597688e2423aacf60186f4491bde.r2.dev";

const BASE_URL = (import.meta.env.VITE_AUDIO_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");

/** Adresse en ligne du MP3 d'un chapitre. */
export function audioUrl({ book, chapter }: ChapterRef): string {
  return `${BASE_URL}/${book}/${chapter}.mp3`;
}
