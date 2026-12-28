/**
 * Instances uniques de l'application, créées hors de React : StrictMode ne les double pas.
 */
import { createOffline } from "../offline";
import { createFavorites, createPlayer, hasListened } from "../player";
import type { ChapterRef } from "../types";
import type { PlayerActions } from "../ui/Transport";
import { createNavigation } from "./navigation";
import { createListenTracker, markListened } from "./progress";
import { commandFor } from "./selectors";
import { createValue } from "./store";
import { COMMAND_FAILED } from "./texts";

export const offline = createOffline();
export const downloads = offline.downloads;
export const player = createPlayer({ store: offline.audio });
export const favorites = createFavorites();

const track = createListenTracker((ref) => markListened([ref]));
player.subscribe(() => track(player.getSnapshot(), Date.now()));

export const navigation = createNavigation(window);

/** « unavailable » : base refusée par le navigateur. L'écoute en ligne reste possible. */
export const database = createValue<"ready" | "unavailable">("ready");

export function startDownloads(): void {
  downloads.start().then(
    () => database.set("ready"),
    () => database.set("unavailable"),
  );
}
startDownloads();

/** Message d'une commande refusée, affiché jusqu'à ce qu'on le ferme. */
export const notice = createValue<string | null>(null);

/** Vrai si la commande a abouti. */
export async function run(kind: keyof typeof COMMAND_FAILED, command: () => Promise<void>): Promise<boolean> {
  notice.set(null);
  try {
    await command();
    return true;
  } catch {
    notice.set(COMMAND_FAILED[kind]);
    return false;
  }
}

/** Commandes du lecteur : appelées telles quelles dans le geste de l'utilisateur. */
export const playerActions: PlayerActions = {
  onPlay: player.play,
  onPause: player.pause,
  onRetry: player.retry,
  onNext: player.next,
  onPrevious: player.previous,
  onSkip: player.skip,
  onSeek: player.seekTo,
};

export function playChapter(ref: ChapterRef): void {
  const command = commandFor(player.getSnapshot(), ref);
  if (command === "open") player.open(ref);
  else player[command]();
}

let listened = false;
/** Vrai dès la première écoute. Sans stockage, l'état du lecteur suffit pour la session. */
export function hasStarted(): boolean {
  listened ||= player.getSnapshot().status !== "idle" || hasListened();
  return listened;
}
