import type { Book } from "../types";
import type { ReactNode } from "react";
import styles from "./BookHeader.module.css";
import { Button } from "./Button";
import { FitTitle } from "./FitTitle";
import { plural } from "./format";
import { ChevronLeftIcon, PauseIcon, PlayIcon, StarIcon } from "./icons";
import { BookRelief } from "./Relief";

interface BookHeaderProps {
  book: Book;
  /** Chapitre lancé par le bouton principal. */
  startAt: number;
  resume: boolean;
  /** Un chapitre de ce livre joue : le bouton principal met en pause. */
  playing: boolean;
  current?: number | null | undefined;
  isReady: (chapter: number) => boolean;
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
  const { book, startAt, resume, playing, current, isReady, onBack, onListen, onPause, canListen, favorite, onToggleFavorite, download } = props;
  return (
    <header className={styles.header}>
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
      <FitTitle size="book">{book.name}</FitTitle>
      <div className={styles.relief}>
        <BookRelief book={book} chapter={current} isReady={isReady} size="m" />
      </div>
      <p className={styles.meta}>{plural(book.sizes.length, "chapitre")}</p>
      <div className={styles.actions}>
        <Button variant="primary" wide icon={playing ? <PauseIcon /> : <PlayIcon />} disabled={!canListen && !playing} onClick={playing ? onPause : onListen}>
          {playing ? "Pause" : `${resume ? "Reprendre au chapitre" : "Écouter le chapitre"} ${startAt}`}
        </Button>
        <div className={styles.download}>{download}</div>
      </div>
    </header>
  );
}
