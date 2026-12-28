import type { CSSProperties } from "react";
import type { Book } from "../types";
import { cx } from "./cx";
import styles from "./Relief.module.css";

interface ReliefProps {
  /** Une valeur par trait. La hauteur suit sa racine carrée, pour garder les petites valeurs visibles. */
  values: readonly number[];
  /** Indice du trait repéré en jaune. */
  current?: number | null | undefined;
  /** Trait plein si vrai, atténué sinon. Sans cette fonction, tous les traits sont pleins. */
  solid?: ((index: number) => boolean) | undefined;
  size?: "s" | "m" | "l" | undefined;
  className?: string | undefined;
}

/**
 * L'élément signature : un trait par livre ou par chapitre, tracé avec les vraies données.
 * Décoratif pour les lecteurs d'écran : l'information est toujours écrite à côté.
 */
export function Relief({ values, current = null, solid, size = "m", className }: ReliefProps) {
  const max = Math.max(...values);
  const pitch = 100 / values.length;
  // Plus serré au-delà de 80 traits, pour que les 150 psaumes restent lisibles.
  const bar = `min(${pitch * (values.length > 80 ? 0.7 : 0.56)}%, 0.875rem)`;
  // Le premier et le dernier trait touchent les marges de la page.
  const center = (index: number) =>
    values.length === 1 ? `calc(${bar} / 2)` : `calc(${bar} / 2 + (100% - ${bar}) * ${index / (values.length - 1)})`;
  const height = (value: number) => Math.max(5, Math.sqrt(value / max) * 94);
  return (
    <svg
      className={cx(styles.relief, styles[size], className)}
      style={{ "--count": values.length } as CSSProperties}
      aria-hidden="true"
      focusable="false"
    >
      {current !== null && (
        <rect
          className={styles.mark}
          style={{ x: center(current), width: `clamp(0.75rem, ${pitch}%, 1.75rem)` } as CSSProperties}
          y="0"
          height="100%"
          rx="4"
        />
      )}
      {values.map((value, index) => {
        const h = height(value);
        return (
          <rect
            key={index}
            className={cx(index === current ? styles.here : solid && !solid(index) ? styles.faint : styles.bar)}
            y={`${100 - h}%`}
            style={{ x: center(index), width: bar } as CSSProperties}
            height={`${h}%`}
            rx="1.5"
          />
        );
      })}
    </svg>
  );
}

interface BookReliefProps {
  book: Book;
  /** Chapitre repéré, à partir de 1. */
  chapter?: number | null | undefined;
  /** Chapitres présents sur l'appareil. À omettre quand l'écran ne parle pas de téléchargement. */
  isReady?: ((chapter: number) => boolean) | undefined;
  size?: "s" | "m" | "l" | undefined;
}

/** Silhouette d'un livre : un trait par chapitre, d'autant plus haut que le chapitre est long. */
export function BookRelief({ book, chapter = null, isReady, size }: BookReliefProps) {
  return (
    <Relief
      values={book.durations}
      current={chapter === null ? null : chapter - 1}
      solid={isReady && ((index) => isReady(index + 1))}
      size={size}
    />
  );
}

interface BibleReliefProps {
  books: readonly Book[];
  current?: number | null | undefined;
  isReady?: ((book: Book) => boolean) | undefined;
  size?: "s" | "m" | "l" | undefined;
}

/** La Bible entière : un trait par livre, d'autant plus haut qu'il a de chapitres. */
export function BibleRelief({ books, current = null, isReady, size }: BibleReliefProps) {
  return (
    <Relief
      values={books.map((book) => book.sizes.length)}
      current={current === null ? null : current - 1}
      solid={
        isReady &&
        ((index) => {
          const book = books[index];
          return book !== undefined && isReady(book);
        })
      }
      size={size}
    />
  );
}
