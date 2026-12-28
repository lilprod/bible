import type { Book, BookId } from "../types";
import { Button } from "./Button";
import { plural } from "./format";
import { BibleRelief } from "./Relief";
import styles from "./Shelf.module.css";

interface ShelfProps {
  books: readonly Book[];
  selected: BookId;
  onSelect: (id: BookId) => void;
  onOpen: (id: BookId) => void;
  isReady?: ((book: Book) => boolean) | undefined;
}

/**
 * L'étagère : on glisse le doigt sur les 66 livres, le nom s'affiche, on ouvre.
 * C'est un curseur natif, donc utilisable au clavier. La liste reste l'autre chemin.
 */
export function Shelf({ books, selected, onSelect, onOpen, isReady }: ShelfProps) {
  const book = books[selected - 1];
  if (book === undefined) return null;
  return (
    <div className={styles.shelf}>
      <div className={styles.head}>
        <div>
          <p className={styles.name}>{book.name}</p>
          <p className={styles.meta}>{plural(book.sizes.length, "chapitre")}</p>
        </div>
        <Button variant="primary" className={styles.open} aria-label={`Ouvrir ${book.name}`} onClick={() => onOpen(book.id)}>
          Ouvrir
        </Button>
      </div>
      <div className={styles.track}>
        <BibleRelief books={books} current={selected} isReady={isReady} size="s" />
        <input
          type="range"
          className={styles.range}
          min={1}
          max={books.length}
          value={selected}
          aria-label="Parcourir les livres"
          aria-valuetext={`${book.name}, livre ${selected} sur ${books.length}`}
          onChange={(event) => onSelect(Number(event.currentTarget.value))}
        />
      </div>
      <p className={styles.hint}>Glissez sur les traits pour parcourir les {books.length} livres.</p>
    </div>
  );
}
