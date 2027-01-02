import type { Book, ChapterDownload } from "../types";
import styles from "./ChapterGrid.module.css";
import { cx } from "./cx";
import { chapterStatus, StatusIcon, statusText } from "./Status";

/** Identifiant de la case d'un chapitre, pour y aller directement. */
export const chapterCell = (chapter: number) => `chapitre-${chapter}`;

interface ChapterGridProps {
  book: Book;
  /** Chapitre en cours s'il est dans ce livre. */
  current?: number | null | undefined;
  /** `undefined` : en ligne seulement. */
  downloadOf: (chapter: number) => ChapterDownload | undefined;
  isFavorite?: ((chapter: number) => boolean) | undefined;
  isListened?: ((chapter: number) => boolean) | undefined;
  online: boolean;
  /** Appelé aussi pour un chapitre indisponible hors ligne : l'écran explique alors pourquoi. */
  onPlay: (chapter: number) => void;
}

export function ChapterGrid({ book, current = null, downloadOf, isFavorite, isListened, online, onPlay }: ChapterGridProps) {
  return (
    <ul className={styles.grid}>
      {book.sizes.map((size, index) => {
        const chapter = index + 1;
        const download = downloadOf(chapter);
        const status = chapterStatus(download);
        const away = !online && status !== "ready";
        const here = chapter === current;
        const listened = isListened?.(chapter) ?? false;
        const name = [
          `${book.name} ${chapter}`,
          here && "chapitre en cours",
          statusText(status).toLowerCase(),
          isFavorite?.(chapter) && "favori",
          listened && "écouté",
        ];
        return (
          <li key={chapter}>
            <button
              id={chapterCell(chapter)}
              type="button"
              className={cx(styles.cell, here && styles.here, away && styles.away, listened && styles.listened)}
              aria-label={name.filter(Boolean).join(", ")}
              aria-current={here ? "true" : undefined}
              aria-disabled={away || undefined}
              onClick={() => onPlay(chapter)}
            >
              <span className={styles.number}>{chapter}</span>
              <span className={styles.state}>
                {status !== "online" && (
                  <StatusIcon status={status} size={18} progress={download?.status === "downloading" ? download.receivedBytes / size : 0} />
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface ChapterLegendProps {
  statuses: readonly ("ready" | "queued" | "downloading" | "failed")[];
  /** Au moins un chapitre du livre est écouté. */
  listened?: boolean;
}

/** Explique les signes de la grille. À afficher dès qu'un chapitre du livre a un état. */
export function ChapterLegend({ statuses, listened = false }: ChapterLegendProps) {
  return (
    <ul className={styles.legend}>
      {statuses.map((status) => (
        <li key={status}>
          <StatusIcon status={status} size={18} progress={0.4} />
          {statusText(status)}
        </li>
      ))}
      {listened && (
        <li>
          <span className={cx(styles.blank, styles.listened)} aria-hidden="true" />
          Trait en bas : écouté
        </li>
      )}
      {statuses.length > 0 && (
        <li>
          <span className={styles.blank} aria-hidden="true" />
          Sans signe : en ligne seulement
        </li>
      )}
    </ul>
  );
}
