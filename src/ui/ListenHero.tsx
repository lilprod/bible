import type { Book, PlayerSnapshot } from "../types";
import { Button } from "./Button";
import { FitTitle } from "./FitTitle";
import { formatCount, formatRemaining, formatTime } from "./format";
import { PauseIcon, PlayIcon } from "./icons";
import styles from "./ListenHero.module.css";
import { BibleRelief, BookRelief } from "./Relief";

interface WelcomeHeroProps {
  books: readonly Book[];
  totalChapters: number;
  /** Faux sans connexion, tant que le premier chapitre n'est pas sur l'appareil. */
  canStart: boolean;
  onStart: () => void;
  onBrowse: () => void;
}

/** Première visite : la Bible entière, et un seul geste pour commencer. */
export function WelcomeHero({ books, totalChapters, canStart, onStart, onBrowse }: WelcomeHeroProps) {
  return (
    <section className={styles.hero}>
      <h1 className={styles.welcome}>La Bible à écouter</h1>
      <BibleRelief books={books} current={1} size="l" />
      <p className={styles.meta}>
        Chaque trait est un livre. Écoutez en ligne, ou téléchargez un livre pour l’écouter sans connexion. Version Louis Segond 1910,{" "}
        {formatCount(totalChapters)} chapitres.
      </p>
      <div className={styles.actions}>
        <Button variant="primary" wide icon={<PlayIcon />} disabled={!canStart} onClick={onStart}>
          Écouter {books[0]?.name} 1
        </Button>
        <Button wide className={styles.second} onClick={onBrowse}>
          Choisir un livre
        </Button>
      </div>
    </section>
  );
}

interface ResumeHeroProps {
  book: Book;
  snapshot: PlayerSnapshot;
  onPlay: () => void;
  onPause: () => void;
}

/** Reprise : le chapitre en cours, sa place dans le livre, un bouton. */
export function ResumeHero({ book, snapshot, onPlay, onPause }: ResumeHeroProps) {
  const { current, status, positionSeconds, durationSeconds, rate } = snapshot;
  const active = status === "playing" || status === "loading";
  const time = formatRemaining(positionSeconds, durationSeconds, rate) ?? (positionSeconds > 0 ? `Arrêté à ${formatTime(positionSeconds)}` : null);
  return (
    <section className={styles.hero}>
      <FitTitle>{`${book.name} ${current.chapter}`}</FitTitle>
      <div className={styles.relief}>
        <BookRelief book={book} chapter={current.chapter} size="l" />
      </div>
      <p className={styles.meta}>
        Chapitre {current.chapter} sur {book.sizes.length}. {time !== null && `${time}.`}
      </p>
      <div className={styles.actions}>
        <Button variant="primary" wide icon={active ? <PauseIcon /> : <PlayIcon />} onClick={active ? onPause : onPlay}>
          {active ? "Pause" : positionSeconds > 0 ? "Reprendre" : "Écouter"}
        </Button>
      </div>
    </section>
  );
}
