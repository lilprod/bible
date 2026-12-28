import { useState, useSyncExternalStore } from "react";
import { useDownloads, useFavorites, usePlayer, useSleepLeft } from "../app/hooks";
import { addBookmark, bookmarks, type Bookmark } from "../app/kept";
import { favorites, hasStarted, navigation, notice, player, playerActions } from "../app/services";
import { catalog } from "../data";
import { chapterStatus, downloadOf, ErrorMessage, FullPlayer, MiniPlayer, PLAYER_ERROR_TEXT } from "../ui";
import { BookmarkDialog } from "./Bookmarks";
import styles from "./screens.module.css";

const neighbours = (ref: Parameters<typeof catalog.next>[0]) => ({
  hasPrevious: catalog.previous(ref) !== undefined,
  hasNext: catalog.next(ref) !== undefined,
});

function Mini() {
  const snapshot = usePlayer((s) => s);
  const book = catalog.book(snapshot.current.book);
  if (!book) return null;
  return (
    <MiniPlayer book={book} snapshot={snapshot} {...neighbours(snapshot.current)} actions={playerActions} onExpand={navigation.openPlayer} />
  );
}

/** En bas de l'écran : messages à voir où que l'on soit, puis le mini-lecteur. */
export function PlayerDock() {
  const started = usePlayer(hasStarted);
  const error = usePlayer((s) => s.error);
  const message = useSyncExternalStore(notice.subscribe, notice.get);
  return (
    <>
      {message !== null && (
        <div className={styles.dockError}>
          <ErrorMessage title={message.title} text={message.text} actionLabel="Fermer" onAction={() => notice.set(null)} />
        </div>
      )}
      {error !== null && (
        <div className={styles.dockError}>
          <ErrorMessage
            title={PLAYER_ERROR_TEXT[error].title}
            text={PLAYER_ERROR_TEXT[error].text}
            actionLabel="Réessayer"
            onAction={playerActions.onRetry}
          />
        </div>
      )}
      {started && <Mini />}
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
      onToggleFavorite={() => favorites.toggle(current)}
      onRate={player.setRate}
      onAutoAdvance={player.setAutoAdvance}
      onSleepTimer={player.setSleepTimer}
      onBookmark={() => {
        const now = player.getSnapshot();
        setAdded(addBookmark(now.current, now.positionSeconds));
      }}
    >
      <BookmarkDialog bookmark={open ? added : null} title={bookmarks.isSaved() ? "Marque-page ajouté" : "Marque-page non enregistré"} onClose={() => setAdded(null)} />
    </FullPlayer>
  );
}
