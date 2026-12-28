import type { Book } from "../types";
import type { ReactNode } from "react";
import styles from "./BookHeader.module.css";
import { Button } from "./Button";
import { FitTitle } from "./FitTitle";
import { plural } from "./format";
import { ChevronLeftIcon, PlayIcon, StarIcon } from "./icons";
import { BookRelief } from "./Relief";

interface BookHeaderProps {
  book: Book;
  /** Chapitre lancé par le bouton principal. */
  startAt: number;
  resume: boolean;
  current?: number | null | undefined;
  isReady: (chapter: number) => boolean;
  onBack: () => void;
  onListen: () => void;
  /** Faux si le chapitre de départ n'est pas écoutable maintenant. */
  canListen: boolean;
  favorite: boolean;
  onToggleFavorite: () => void;
  /** `DownloadButton`. */
  download: ReactNode;
}

export function BookHeader(props: BookHeaderProps) {
  const { book, startAt, resume, current, isReady, onBack, onListen, canListen, favorite, onToggleFavorite, download } = props;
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
      <BookRelief book={book} chapter={current} isReady={isReady} size="m" />
      <p className={styles.meta}>{plural(book.sizes.length, "chapitre")}. Un trait par chapitre, plus haut s’il est plus long.</p>
      <div className={styles.actions}>
        <Button variant="primary" wide icon={<PlayIcon />} disabled={!canListen} onClick={onListen}>
          {resume ? "Reprendre au chapitre" : "Écouter le chapitre"} {startAt}
        </Button>
        <div className={styles.download}>{download}</div>
      </div>
    </header>
  );
}
