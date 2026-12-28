import { memo } from "react";
import {
  useDatabase,
  useDownloads,
  useKeepFocus,
  useOnline,
  usePaused,
  useStatuses,
  useStorage,
} from "../app/hooks";
import { LIBRARY } from "../app/routes";
import { listedBooks, missingFromBible, sameOffline, splitListed, totals, type ListedBook } from "../app/selectors";
import { downloads, navigation, run, startDownloads } from "../app/services";
import { NO_DATABASE, spaceWarning, STORAGE_FULL } from "../app/texts";
import { catalog } from "../data";
import type { Book } from "../types";
import {
  BibleRelief,
  Button,
  Columns,
  DownloadList,
  DownloadRow,
  EmptyState,
  ErrorMessage,
  formatBytes,
  PageTitle,
  plural,
  ProgressBar,
  Section,
  StorageGauge,
  summarizeBook,
} from "../ui";
import { InstallOffer } from "./InstallOffer";
import { useRemoval } from "./RemoveDialog";
import styles from "./screens.module.css";

/** Chaque ligne suit son seul livre : la progression de l'une ne redessine pas les autres. */
const Row = memo(function Row({ book, onRemove }: { book: Book; onRemove: (book: Book) => void }) {
  const offline = useDownloads((chapters) => summarizeBook(book, chapters), sameOffline);
  const paused = usePaused();
  const online = useOnline();
  const refs = () => catalog.chaptersOf(book.id);
  return (
    <DownloadRow
      book={book}
      offline={offline}
      paused={online ? paused : "offline"}
      onOpen={() => navigation.go({ screen: "book", book: book.id })}
      onCancel={() => void run("cancel", () => downloads.cancel(refs()))}
      onRetry={() => void run("download", () => downloads.enqueue(refs()))}
      onRemove={() => onRemove(book)}
    />
  );
});

/** Avancement d'ensemble quand plusieurs livres sont dans la file. */
function QueueProgress({ books }: { books: readonly Book[] }) {
  const { received, total } = useDownloads(
    (chapters) => totals(books, chapters),
    (a, b) => a.received === b.received && a.total === b.total,
  );
  return (
    <div className={styles.spaced}>
      <p className={styles.note}>
        {plural(books.length, "livre")}, {formatBytes(received)} sur {formatBytes(total)}
      </p>
      <ProgressBar value={received / Math.max(1, total)} label="Téléchargement de tous les livres en attente" />
    </div>
  );
}

function WholeBible({ availableBytes }: { availableBytes: number | null }) {
  const chapters = useStatuses();
  const online = useOnline();
  const { refs, bytes } = missingFromBible(chapters);
  if (refs.length === 0) return null;
  const whole = refs.length === catalog.totalChapters;
  const warning = spaceWarning(bytes, availableBytes);
  return (
    <Section title="Toute la Bible">
      <p className={styles.note}>
        {whole ? `${plural(catalog.books.length, "livre")}, ${formatBytes(catalog.totalBytes)}.` : "Le reste de la Bible."} Prévoyez du
        temps et de la place.
      </p>
      {warning !== null && (
        <div className={styles.spaced}>
          <ErrorMessage title="La place risque de manquer" text={warning} />
        </div>
      )}
      <Button wide disabled={!online} onClick={() => void run("download", () => downloads.enqueue(refs))}>
        Télécharger, {formatBytes(bytes)}
      </Button>
      {!online && <p className={styles.note}>Reconnectez-vous pour télécharger.</p>}
    </Section>
  );
}

function Lists() {
  const chapters = useStatuses();
  const signature = useDownloads(listedBooks);
  const paused = usePaused();
  const online = useOnline();
  const storage = useStorage();
  const removal = useRemoval();
  const keepFocus = useKeepFocus<HTMLDivElement>();
  const { active, kept } = splitListed(signature);

  const isReady = (book: Book) => summarizeBook(book, chapters).status === "ready";
  const readyBooks = kept.filter(({ status }) => status === "ready").length;
  const books = (list: readonly ListedBook[]) => list.map(({ book }) => <Row key={book.id} book={book} onRemove={removal.ask} />);
  const failed = active.filter(({ status }) => status === "failed");
  const waiting = active.filter(({ status }) => status !== "failed");
  const pending = waiting.map(({ book }) => book);
  const held = !online || paused !== null;

  return (
    <div ref={keepFocus}>
      {active.length === 0 && kept.length === 0 ? (
        <>
          <BibleRelief books={catalog.books} isReady={() => false} size="m" />
          <div style={{ marginTop: "var(--s6)" }}>
            <EmptyState
              title="Écoutez sans connexion"
              text="Téléchargez un livre en Wi-Fi. Il restera sur cet appareil, même en mode avion."
              action={
                <Button variant="primary" wide onClick={() => navigation.go(LIBRARY)}>
                  Choisir un livre
                </Button>
              }
            />
          </div>
        </>
      ) : (
        <>
          {paused === "storage-full" && (
            <div className={styles.spaced}>
              <ErrorMessage
                title={STORAGE_FULL.title}
                text={STORAGE_FULL.text}
                actionLabel="Reprendre"
                onAction={() => void run("resume", () => downloads.resume())}
              />
            </div>
          )}
          <BibleRelief books={catalog.books} isReady={isReady} size="m" />
          <p style={{ color: "var(--ink-2)", margin: "var(--s3) 0 var(--s6)" }}>
            {plural(readyBooks, "livre")} sur 66, en traits pleins.
          </p>
          {storage && <StorageGauge audioBytes={storage.audioBytes} availableBytes={storage.availableBytes} />}
          <Columns>
            {failed.length > 0 && (
              <Section title="À réessayer">
                <DownloadList>{books(failed)}</DownloadList>
              </Section>
            )}
            {pending.length > 0 && (
              <Section
                title={held ? "En pause" : "En cours"}
                aside={
                  paused === "storage-full" || !online ? undefined : (
                    <Button
                      variant="primary"
                      style={{ minHeight: "3rem", fontSize: "var(--text-m)", margin: 0 }}
                      onClick={() =>
                        void (paused === "user" ? run("resume", () => downloads.resume()) : run("pause", () => downloads.pause()))
                      }
                    >
                      {paused === "user" ? "Reprendre" : "Mettre en pause"}
                    </Button>
                  )
                }
              >
                {!held && <p className={styles.note}>Gardez l’application ouverte.</p>}
                {pending.length > 1 && (
                  <>
                    <QueueProgress books={pending} />
                    <Button
                      variant="quiet"
                      className={styles.flush}
                      onClick={() => void run("cancel", () => downloads.cancel(pending.flatMap((book) => catalog.chaptersOf(book.id))))}
                    >
                      Tout annuler
                    </Button>
                  </>
                )}
                <DownloadList>{books(waiting)}</DownloadList>
              </Section>
            )}
            {kept.length > 0 && (
              <Section title="Sur cet appareil">
                <DownloadList>{books(kept)}</DownloadList>
              </Section>
            )}
          </Columns>
        </>
      )}
      <WholeBible availableBytes={storage?.availableBytes ?? null} />
      {removal.dialog}
    </div>
  );
}

export function DownloadsScreen() {
  const database = useDatabase();
  return (
    <>
      <PageTitle>Téléchargements</PageTitle>
      {database === "unavailable" ? (
        <ErrorMessage title={NO_DATABASE.title} text={NO_DATABASE.text} actionLabel="Réessayer" onAction={startDownloads} />
      ) : (
        <Lists />
      )}
      <InstallOffer />
    </>
  );
}
