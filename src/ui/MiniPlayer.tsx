import type { Book, PlayerSnapshot } from "../types";
import styles from "./MiniPlayer.module.css";
import { formatRemaining, formatTime, PLAYER_ERROR_TEXT } from "./format";
import { ChevronDownIcon } from "./icons";
import { PlayButton, Transport, type PlayerActions } from "./Transport";
import { SeekSlider } from "./SeekSlider";

interface MiniPlayerProps {
  book: Book;
  snapshot: PlayerSnapshot;
  hasPrevious: boolean;
  hasNext: boolean;
  actions: PlayerActions;
  onExpand: () => void;
}

/** Barre permanente. Sur mobile : titre et lecture. Sur ordinateur : toutes les commandes courantes. */
export function MiniPlayer({ book, snapshot, hasPrevious, hasNext, actions, onExpand }: MiniPlayerProps) {
  const { status, positionSeconds, durationSeconds, current, rate, error } = snapshot;
  const title = `${book.name} ${current.chapter}`;
  const detail =
    error !== null
      ? error === "offline" ? "Hors ligne" : PLAYER_ERROR_TEXT[error].title
      : status === "loading"
        ? "Chargement"
        : (formatRemaining(positionSeconds, durationSeconds, rate) ?? (positionSeconds > 0 ? `Arrêté à ${formatTime(positionSeconds)}` : "Prêt à écouter"));
  const done = durationSeconds ? Math.min(100, (positionSeconds / durationSeconds) * 100) : 0;
  return (
    <section className={styles.mini} aria-label="Lecteur">
      <div className={styles.progress} aria-hidden="true">
        <span style={{ width: `${done}%` }} />
      </div>
      <button type="button" className={styles.open} onClick={onExpand}>
        <span className={styles.chevron}>
          <ChevronDownIcon />
        </span>
        <span className={styles.text}>
          <strong>{title}</strong>
          <span>{detail}</span>
        </span>
        <span className="sr-only">. Ouvrir le lecteur</span>
      </button>
      <div className={styles.compact}>
        <PlayButton status={status} onPlay={actions.onPlay} onPause={actions.onPause} />
      </div>
      <div className={styles.extended}>
        <Transport status={status} hasPrevious={hasPrevious} hasNext={hasNext} actions={actions} size="s" />
        <SeekSlider position={positionSeconds} duration={durationSeconds} onSeek={actions.onSeek} inline />
      </div>
    </section>
  );
}
