import { bookCover, chapterCover } from "../data";
import type { Book, ChapterRef } from "../types";
import { CoverArt } from "./CoverArt";
import { cx } from "./cx";
import { formatBytes, plural } from "./format";
import { ChevronRightIcon, PlayIcon } from "./icons";
import type { BookOffline } from "./offline";
import { StatusLabel } from "./Status";
import styles from "./Rows.module.css";

export interface BookListItem {
  readonly book: Book;
  readonly offline: BookOffline;
  /** Nombre de chapitres écoutés. */
  readonly listened?: number;
}

interface BookListProps {
  /** Sans les titres de section, quand la page en montre une seule. */
  flat?: boolean;
  items: readonly BookListItem[];
  /** Livre en cours d'écoute, repéré en jaune. */
  current?: number | null | undefined;
  /** Sans connexion, l'état « en ligne seulement » devient visible sur chaque livre concerné. */
  online: boolean;
  onOpen: (book: Book) => void;
}

/** Livres regroupés par section, dans l'ordre. À appeler une fois par Testament. */
export function BookList({ items, current = null, online, onOpen, flat = false }: BookListProps) {
  const groups: { section: string; items: BookListItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && (flat || last.section === item.book.section)) last.items.push(item);
    else groups.push({ section: item.book.section, items: [item] });
  }
  return (
    <div className={styles.groups}>
      {groups.map((group) => (
        <section key={group.section} className={cx(styles.group, flat && styles.flat)}>
          {!flat && <h3>{group.section}</h3>}
          <ul>
            {group.items.map(({ book, offline, listened = 0 }) => (
              <li key={book.id}>
                <button type="button" className={cx(styles.row, !online && offline.readyChapters === 0 && styles.away)} onClick={() => onOpen(book)}>
                  <CoverArt cover={bookCover(book.id)} size="s" />
                  <span className={styles.main}>
                    <span className={cx(styles.name, book.id === current && styles.here)}>
                      {book.name}
                      {book.id === current && <span className="sr-only"> (livre en cours)</span>}
                    </span>
                    <span className={styles.sub}>
                      <BookSubtitle offline={offline} online={online} />
                    </span>
                    {listened > 0 && (
                      <span className={styles.sub}>{listened === book.sizes.length ? "Écouté en entier" : `${plural(listened, "chapitre")} ${listened > 1 ? "écoutés" : "écouté"}`}</span>
                    )}
                  </span>
                  <ChevronRightIcon size={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function BookSubtitle({ offline, online }: { offline: BookOffline; online: boolean }) {
  const { status, readyChapters, totalChapters, receivedBytes, totalBytes } = offline;
  if (status === "online" && online) return <>{plural(totalChapters, "chapitre")}</>;
  const count = `${readyChapters} sur ${plural(totalChapters, "chapitre")}`;
  return (
    <StatusLabel status={status} progress={receivedBytes / totalBytes} size={18}>
      {status === "partial" || status === "downloading" ? count : undefined}
    </StatusLabel>
  );
}

interface ChapterListItem {
  readonly ref: ChapterRef;
  readonly label: string;
  readonly bytes: number;
  readonly available: boolean;
  /** Remplace l'état hors ligne sous le nom. */
  readonly detail?: string;
}

interface ChapterListProps {
  items: readonly ChapterListItem[];
  onPlay: (ref: ChapterRef) => void;
}

/** Liste courte de chapitres à lancer : suite de la lecture, favoris. */
export function ChapterList({ items, onPlay }: ChapterListProps) {
  return (
    <ul>
      {items.map(({ ref, label, bytes, available, detail }) => (
        <li key={`${ref.book}/${ref.chapter}`}>
          <button type="button" className={styles.row} onClick={() => onPlay(ref)}>
            <CoverArt cover={chapterCover(ref)} size="s" />
            <span className={styles.main}>
              <span className={styles.name}>{label}</span>
              <span className={styles.sub}>
                {detail ?? (available ? <StatusLabel status="ready" size={18} /> : `En ligne, ${formatBytes(bytes)}`)}
              </span>
            </span>
            <span className="sr-only">. Écouter</span>
            <PlayIcon size={20} />
          </button>
        </li>
      ))}
    </ul>
  );
}
