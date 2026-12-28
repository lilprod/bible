import { memo, useCallback, useSyncExternalStore } from "react";
import {
  useDatabase,
  useDownloads,
  useFavorites,
  useGridDownloads,
  useKeepFocus,
  useOnline,
  usePaused,
  usePlayer,
} from "../app/hooks";
import { favoriteBooks, toggleFavoriteBook } from "../app/kept";
import { listenedIn } from "../app/progress";
import { DOWNLOADS, LIBRARY } from "../app/routes";
import { sameOffline } from "../app/selectors";
import { downloads, hasStarted, navigation, playChapter, playerActions, run } from "../app/services";
import { NO_DATABASE, STORAGE_FULL } from "../app/texts";
import { catalog } from "../data";
import type { Book, BookId } from "../types";
import {
  BookHeader,
  ChapterGrid,
  ChapterLegend,
  chapterStatus,
  DownloadButton,
  downloadOf,
  ErrorMessage,
  Section,
  summarizeBook,
} from "../ui";
import { BookProgress, useProgress } from "./Progression";
import { ChapterJump } from "./ChapterJump";
import { useRemoval } from "./RemoveDialog";
import styles from "./screens.module.css";

const SIGNS = ["ready", "downloading", "queued", "failed"] as const;

/** Seule partie de l'écran qui suit l'avancement du téléchargement. */
function BookDownload({ book, onRemove }: { book: Book; onRemove: (book: Book) => void }) {
  const offline = useDownloads((chapters) => summarizeBook(book, chapters), sameOffline);
  const paused = usePaused();
  const online = useOnline();
  const database = useDatabase();
  const keepFocus = useKeepFocus<HTMLDivElement>();
  if (database === "unavailable") return <p className={styles.note}>{NO_DATABASE.text}</p>;
  const refs = catalog.chaptersOf(book.id);
  const download = () => void run("download", () => downloads.enqueue(refs));
  return (
    <div ref={keepFocus} className={styles.stack}>
      <DownloadButton
        book={book}
        offline={offline}
        paused={online ? paused : "offline"}
        online={online}
        onDownload={download}
        onRetry={download}
        onCancel={() => void run("cancel", () => downloads.cancel(refs))}
        onRemove={() => onRemove(book)}
        onResume={() => void run("resume", () => downloads.resume())}
      />
      {paused === "storage-full" && offline.status === "queued" && (
        <ErrorMessage
          title={STORAGE_FULL.title}
          text="Voyez comment libérer de la place."
          actionLabel="Ouvrir les téléchargements"
          onAction={() => navigation.go(DOWNLOADS)}
        />
      )}
    </div>
  );
}

const Chapters = memo(function Chapters({ book }: { book: Book }) {
  const chapters = useGridDownloads();
  const online = useOnline();
  const favorites = useFavorites();
  const heard = useProgress();
  const current = usePlayer((s) => (hasStarted() && s.current.book === book.id ? s.current.chapter : null));
  const status = (chapter: number) => downloadOf(chapters, { book: book.id, chapter });
  const shown = SIGNS.filter((sign) => book.sizes.some((_, index) => chapterStatus(status(index + 1)) === sign));
  const listened = listenedIn(book.id, heard) > 0;
  return (
    <Section title="Chapitres">
      <ChapterJump count={book.sizes.length} current={current} />
      <ChapterGrid
        book={book}
        current={current}
        downloadOf={status}
        isFavorite={(chapter) => favorites.has(`${book.id}/${chapter}`)}
        isListened={(chapter) => heard[`${book.id}/${chapter}`] !== undefined}
        online={online}
        onPlay={(chapter) => playChapter({ book: book.id, chapter })}
      />
      {(shown.length > 0 || listened) && <ChapterLegend statuses={shown} listened={listened} />}
      <BookProgress book={book} />
    </Section>
  );
});

export function BookScreen({ id }: { id: BookId }) {
  const book = catalog.book(id);
  const online = useOnline();
  const current = usePlayer((s) => (hasStarted() && s.current.book === id ? s.current.chapter : null));
  const playing = usePlayer((s) => s.current.book === id && (s.status === "playing" || s.status === "loading"));
  const startAt = current ?? 1;
  const startReady = useDownloads((chapters) => downloadOf(chapters, { book: id, chapter: startAt })?.status === "ready");
  const downloaded = useGridDownloads();
  const favorite = useSyncExternalStore(favoriteBooks.subscribe, favoriteBooks.get).includes(id);
  const removal = useRemoval();
  const isReady = useCallback((chapter: number) => downloadOf(downloaded, { book: id, chapter })?.status === "ready", [downloaded, id]);
  if (!book) return null;
  return (
    <>
      <BookHeader
        book={book}
        startAt={startAt}
        resume={current !== null}
        playing={playing}
        current={current}
        isReady={isReady}
        canListen={online || startReady}
        favorite={favorite}
        onToggleFavorite={() => toggleFavoriteBook(id)}
        onBack={() => navigation.backTo(LIBRARY)}
        onListen={current === null ? () => playChapter({ book: id, chapter: 1 }) : playerActions.onPlay}
        onPause={playerActions.onPause}
        download={<BookDownload book={book} onRemove={removal.ask} />}
      />
      <Chapters book={book} />
      {removal.dialog}
    </>
  );
}
