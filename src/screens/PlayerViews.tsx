import { useState, useSyncExternalStore } from "react";
import { useDownloads, useFavorites, usePlayer, useReadyCount, useSleepLeft } from "../app/hooks";
import { addBookmark, bookmarks, type Bookmark } from "../app/kept";
import { DOWNLOADS } from "../app/routes";
import { errorClosed, favorites, hasStarted, navigation, notice, player, playerActions, playerClosed, stopListening } from "../app/services";
import { catalog } from "../data";
import { chapterStatus, downloadOf, FullPlayer, MiniPlayer, Notice, PLAYER_ERROR_TEXT, Transport } from "../ui";
import { BookmarkDialog } from "./Bookmarks";
import { ChapterText } from "./ChapterText";
import styles from "./screens.module.css";

const neighbours = (ref: Parameters<typeof catalog.next>[0]) => ({
  hasPrevious: catalog.previous(ref) !== undefined,
  hasNext: catalog.next(ref) !== undefined,
});

/** Le bouton touché disparaît avec la barre : le focus revient au contenu. */
function closeBar(): void {
  stopListening();
  document.getElementById("contenu")?.focus({ preventScroll: true });
}

/** Barre du lecteur : dès la première écoute, sauf si la personne l'a fermée. */
export function useBarShown(): boolean {
  const closed = useSyncExternalStore(playerClosed.subscribe, playerClosed.get);
  const idle = usePlayer((s) => s.status === "idle");
  return usePlayer(hasStarted) && !(closed && idle);
}

function Mini() {
  const snapshot = usePlayer((s) => s);
  const book = catalog.book(snapshot.current.book);
  if (!book) return null;
  return (
    <MiniPlayer book={book} snapshot={snapshot} {...neighbours(snapshot.current)} actions={playerActions} onExpand={navigation.openPlayer} onClose={closeBar} />
  );
}

const showBooks = () => {
  errorClosed.set(true);
  navigation.go(DOWNLOADS);
};

/** Ce qui débloque : relancer, ou sans connexion choisir parmi ce qui est sur l'appareil. */
function useErrorAction(): { actionLabel: string; onAction: () => void } | null {
  const error = usePlayer((s) => s.error);
  const ready = useReadyCount();
  if (error !== "offline") return { actionLabel: "Réessayer", onAction: playerActions.onRetry };
  return ready > 0 ? { actionLabel: "Voir mes livres", onAction: showBooks } : null;
}

/** Erreur de lecture à montrer, sauf si la personne a fermé le message. */
export function useShownError() {
  const error = usePlayer((s) => s.error);
  return useSyncExternalStore(errorClosed.subscribe, errorClosed.get) ? null : error;
}

/** En bas de l'écran : messages à voir où que l'on soit, puis le mini-lecteur. */
export function PlayerDock() {
  const shown = useBarShown();
  const error = useShownError();
  const action = useErrorAction();
  const message = useSyncExternalStore(notice.subscribe, notice.get);
  return (
    <>
      {message !== null && (
        <div className={styles.dockError}>
          <Notice title={message.title} text={message.text} onClose={() => notice.set(null)} />
        </div>
      )}
      {error !== null && (
        <div className={styles.dockError}>
          {/* Hors ligne, le bandeau du haut dit déjà de se reconnecter. */}
          <Notice title={PLAYER_ERROR_TEXT[error].title} text={error === "offline" ? undefined : PLAYER_ERROR_TEXT[error].text} {...action} onClose={() => errorClosed.set(true)} />
        </div>
      )}
      {shown && <Mini />}
    </>
  );
}

export function FullPlayerPanel({ open }: { open: boolean }) {
  // Fermé, il ne suit que le chapitre : la position ne le redessine pas.
  usePlayer((s) => (open ? s : s.current));
  const snapshot = player.getSnapshot();
  const { current } = snapshot;
  const offline = useDownloads((chapters) => chapterStatus(downloadOf(chapters, current)));
  const favorite = useFavorites().has(catalog.toKey(current));
  const left = useSleepLeft();
  const errorAction = useErrorAction();
  const [added, setAdded] = useState<Bookmark | null>(null);
  if (!open && added !== null) setAdded(null);
  const book = catalog.book(current.book);
  if (!book) return null;
  return (
    <FullPlayer
      open={open}
      onClose={navigation.closePlayer}
      book={book}
      snapshot={snapshot}
      offline={offline}
      favorite={favorite}
      sleepLeft={left}
      {...neighbours(current)}
      actions={playerActions}
      errorAction={errorAction}
      onToggleFavorite={() => favorites.toggle(current)}
      text={
        <ChapterText
          current={current}
          open={open}
          transport={<Transport status={snapshot.status} size="s" {...neighbours(current)} actions={playerActions} />}
        />
      }
      onRate={player.setRate}
      onAutoAdvance={player.setAutoAdvance}
      onSleepTimer={player.setSleepTimer}
      onStop={() => {
        stopListening();
        navigation.closePlayer();
      }}
      onOpenBook={() => navigation.go({ screen: "book", book: book.id })}
      onBookmark={() => {
        const now = player.getSnapshot();
        setAdded(addBookmark(now.current, now.positionSeconds));
      }}
    >
      <BookmarkDialog bookmark={open ? added : null} title={bookmarks.isSaved() ? "Marque-page ajouté" : "Marque-page non enregistré"} onClose={() => setAdded(null)} />
    </FullPlayer>
  );
}
