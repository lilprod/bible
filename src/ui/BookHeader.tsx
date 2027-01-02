import { aboutBook, bookCover, coverCredit } from "../data";
import type { Book } from "../types";
import type { ReactNode } from "react";
import styles from "./BookHeader.module.css";
import { Backdrop } from "./AppShell";
import { Button } from "./Button";
import { CoverArt } from "./CoverArt";
import { formatDuration, plural } from "./format";
import { ChevronLeftIcon, PauseIcon, PlayIcon, StarIcon } from "./icons";

interface BookHeaderProps {
  book: Book;
  /** Chapitre lancé par le bouton principal. */
  startAt: number;
  resume: boolean;
  /** Un chapitre de ce livre joue : le bouton principal met en pause. */
  playing: boolean;
  onBack: () => void;
  onListen: () => void;
  onPause: () => void;
  /** Faux si le chapitre de départ n'est pas écoutable maintenant. */
  canListen: boolean;
  favorite: boolean;
  onToggleFavorite: () => void;
  /** `DownloadButton`. */
  download: ReactNode;
}

export function BookHeader(props: BookHeaderProps) {
  const { book, startAt, resume, playing, onBack, onListen, onPause, canListen, favorite, onToggleFavorite, download } = props;
  const cover = bookCover(book.id);
  return (
    <header className={styles.header}>
      <Backdrop color={cover.tint} />
      <div className={styles.top}>
        <button type="button" className={styles.back} onClick={onBack}>
          <ChevronLeftIcon size={20} />
          Bibliothèque
        </button>
        <button type="button" className={styles.favorite} aria-pressed={favorite} onClick={onToggleFavorite}>
          <StarIcon filled={favorite} />
          Favori
        </button>
      </div>
      <CoverArt cover={cover} size="l" eager className={styles.art} />
      <div className={styles.words}>
        <h1>{book.name}</h1>
        <p>{aboutBook(book.id)}</p>
        <p className={styles.meta}>
          {book.section}, {plural(book.sizes.length, "chapitre")}, {formatDuration(book.durations.reduce((a, b) => a + b, 0))}
        </p>
      </div>
      <div className={styles.actions}>
        <Button variant="primary" wide icon={playing ? <PauseIcon /> : <PlayIcon />} disabled={!canListen && !playing} onClick={playing ? onPause : onListen}>
          {playing ? "Pause" : `${resume ? "Reprendre au chapitre" : "Écouter le chapitre"} ${startAt}`}
        </Button>
        <div className={styles.download}>{download}</div>
      </div>
    </header>
  );
}

/** À placer en bas de la page du livre. */
export function BookCredit({ book }: { book: Book }) {
  return <p className={styles.credit}>Image : {coverCredit(bookCover(book.id))}. The Metropolitan Museum of Art, New York, domaine public.</p>;
}
