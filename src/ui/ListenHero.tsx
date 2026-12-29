import type { CSSProperties } from "react";
import { bookCover, chapterCover } from "../data";
import type { Book, PlayerSnapshot } from "../types";
import { Button, IconButton } from "./Button";
import { CoverArt } from "./CoverArt";
import { formatCount, formatRemaining, formatTime } from "./format";
import { CloseIcon, PauseIcon, PlayIcon } from "./icons";
import styles from "./ListenHero.module.css";

/** « Le voyage des mages » : l'image d'accueil. */
const WELCOME = bookCover(33);

interface WelcomeHeroProps {
  totalChapters: number;
  /** Faux sans connexion, tant que le premier chapitre n'est pas sur l'appareil. */
  canStart: boolean;
  onStart: () => void;
  onBrowse: () => void;
}

/** Première visite : une grande image, et un seul geste pour commencer. */
export function WelcomeHero({ totalChapters, canStart, onStart, onBrowse }: WelcomeHeroProps) {
  return (
    <section className={styles.welcome}>
      <CoverArt cover={WELCOME} size="l" eager className={styles.scene} />
      <div className={styles.words}>
        <h1>La Bible à écouter</h1>
        <p className={styles.meta}>
          {formatCount(totalChapters)} chapitres en français, version Louis Segond 1910. En ligne, ou sans connexion une fois téléchargés.
        </p>
        <div className={styles.actions}>
          <Button variant="primary" wide icon={<PlayIcon />} disabled={!canStart} onClick={onStart}>
            Écouter Genèse 1
          </Button>
          <Button wide className={styles.second} onClick={onBrowse}>
            Choisir un livre
          </Button>
        </div>
      </div>
    </section>
  );
}

interface ResumeHeroProps {
  book: Book;
  snapshot: PlayerSnapshot;
  onPlay: () => void;
  onPause: () => void;
  /** Ferme l'encart, pour choisir autre chose. */
  onClose: () => void;
}

/** Reprise : l'image du chapitre en cours, où l'on en est, un bouton. */
export function ResumeHero({ book, snapshot, onPlay, onPause, onClose }: ResumeHeroProps) {
  const { current, status, positionSeconds, durationSeconds, rate } = snapshot;
  const active = status === "playing" || status === "loading";
  const time = formatRemaining(positionSeconds, durationSeconds, rate) ?? (positionSeconds > 0 ? `Arrêté à ${formatTime(positionSeconds)}` : null);
  const cover = chapterCover(current);
  const title = `${book.name} ${current.chapter}`;
  return (
    <section className={styles.resume} data-theme="dark" style={{ "--tint": cover.tint } as CSSProperties}>
      <CoverArt cover={cover} size="m" eager className={styles.thumb} />
      <div className={styles.now}>
        <h1>{title}</h1>
        <p>
          Chapitre {current.chapter} sur {book.sizes.length}. {time !== null && `${time}.`}
        </p>
      </div>
      <Button variant="primary" wide className={styles.go} icon={active ? <PauseIcon /> : <PlayIcon />} onClick={active ? onPause : onPlay}>
        {active ? "Pause" : positionSeconds > 0 ? "Reprendre" : "Écouter"}
      </Button>
      {/* Seulement à l'arrêt, comme la croix de la barre de lecture. */}
      {!active && (
        <IconButton label={`Fermer ${title}`} className={styles.close} onClick={onClose}>
          <CloseIcon />
        </IconButton>
      )}
    </section>
  );
}
