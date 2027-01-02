/**
 * Instances uniques de l'application, créées hors de React : StrictMode ne les double pas.
 */
import { chapterCover, coverUrl } from "../data";
import { createOffline } from "../offline";
import { createFavorites, createPlayer, hasListened } from "../player";
import type { ChapterRef } from "../types";
import type { PlayerActions } from "../ui/Transport";
import { createHistoryKeeper } from "./history";
import { createNavigation } from "./navigation";
import { notice, warnUnsaved } from "./notice";
import { createPersisted } from "./persisted";
import { markHeard } from "./plans";
import { createListenTracker } from "./progress";
import { commandFor } from "./selectors";
import { createValue } from "./store";
import { COMMAND_FAILED } from "./texts";

export const offline = createOffline();
export const downloads = offline.downloads;
export const player = createPlayer({
  store: offline.audio,
  artworkOf(ref) {
    const { key } = chapterCover(ref);
    return ([["m", "480x480"], ["l", "960x960"]] as const).map(([size, sizes]) => ({
      src: new URL(coverUrl(key, size), location.origin).href,
      sizes,
      type: "image/webp",
    }));
  },
});
export const favorites = createFavorites({ onUnsaved: warnUnsaved });

const track = createListenTracker((ref) => markHeard([ref]));
player.subscribe(() => track(player.getSnapshot(), Date.now()));

const history = createHistoryKeeper();
player.subscribe(() => history.observe(player.getSnapshot(), Date.now()));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") history.flush(Date.now());
});

/** Deux onglets ouverts : lancer l'un met l'autre en pause. */
if (typeof BroadcastChannel !== "undefined") {
  const channel = new BroadcastChannel("bible-audio-lecture");
  let playing = false;
  player.subscribe(() => {
    const now = player.getSnapshot().status === "playing";
    if (now && !playing) channel.postMessage("playing");
    playing = now;
  });
  channel.onmessage = () => player.pause();
}

/** Message d'erreur de lecture fermé à la main. Une nouvelle erreur se montre à nouveau. */
export const errorClosed = createValue(false);
player.subscribe(() => {
  if (player.getSnapshot().error === null) errorClosed.set(false);
});

/** Écoute fermée à la main : la barre du lecteur reste cachée, même après réouverture, jusqu'à la prochaine écoute. */
export const playerClosed = createPersisted("bible-audio-lecteur-ferme", (data) => data === true);
player.subscribe(() => {
  if (playerClosed.get() && player.getSnapshot().status !== "idle") playerClosed.update(() => false);
});

/** Encart « Reprendre » de l'accueil fermé à la main, pour choisir autre chose. Il revient à la prochaine écoute. */
export const resumeClosed = createPersisted("bible-audio-reprise-fermee", (data) => data === true);
player.subscribe(() => {
  if (resumeClosed.get() && player.getSnapshot().status !== "idle") resumeClosed.update(() => false);
});

export const navigation = createNavigation(window);

/** Menu ouvert par-dessus l'écran. */
export const menuOpen = createValue(false);

/** « unavailable » : base refusée par le navigateur. L'écoute en ligne reste possible. */
export const database = createValue<"ready" | "unavailable">("ready");

export function startDownloads(): void {
  downloads.start().then(
    () => database.set("ready"),
    () => database.set("unavailable"),
  );
}
startDownloads();

export { notice };

/** Vrai si la commande a abouti. */
export async function run(kind: keyof typeof COMMAND_FAILED, command: () => Promise<void>): Promise<boolean> {
  notice.set(null);
  try {
    await command();
    return true;
  } catch {
    notice.set({ title: COMMAND_FAILED[kind], text: "Réessayez dans un instant." });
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

/** Coupe le son et retire la barre. La position reste : « Reprendre » repart au même endroit. */
export function stopListening(): void {
  playerClosed.update(() => true);
  player.stop();
}

/** Ferme l'encart « Reprendre », et l'écoute avec. */
export function dismissResume(): void {
  stopListening();
  resumeClosed.update(() => true);
}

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
