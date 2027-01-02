import type { CSSProperties } from "react";
import { chapterCover } from "../data";
import type { Book, PlayerSnapshot } from "../types";
import styles from "./MiniPlayer.module.css";
import { formatRemaining, formatTime, PLAYER_ERROR_TEXT } from "./format";
import { IconButton } from "./Button";
import { CoverArt } from "./CoverArt";
import { cx } from "./cx";
import { CloseIcon } from "./icons";
import { PlayButton, Transport, type PlayerActions } from "./Transport";
import { SeekSlider } from "./SeekSlider";

interface MiniPlayerProps {
  book: Book;
  snapshot: PlayerSnapshot;
  hasPrevious: boolean;
  hasNext: boolean;
  actions: PlayerActions;
  onExpand: () => void;
  /** Ferme l'écoute et retire la barre. */
  onClose: () => void;
}

/** Barre permanente. Sur mobile : titre et lecture. Sur ordinateur : toutes les commandes courantes. */
export function MiniPlayer({ book, snapshot, hasPrevious, hasNext, actions, onExpand, onClose }: MiniPlayerProps) {
  const { status, positionSeconds, durationSeconds, current, rate, error } = snapshot;
  const title = `${book.name} ${current.chapter}`;
  const detail =
    error !== null
      ? error === "offline" ? "Hors ligne" : PLAYER_ERROR_TEXT[error].title
      : status === "loading"
        ? "Chargement"
        : (formatRemaining(positionSeconds, durationSeconds, rate) ?? (positionSeconds > 0 ? `Arrêté à ${formatTime(positionSeconds)}` : "Prêt à écouter"));
  const busy = status === "playing" || status === "loading";
  const done = durationSeconds ? Math.min(100, (positionSeconds / durationSeconds) * 100) : 0;
  const cover = chapterCover(current);
  return (
    <section className={styles.mini} aria-label="Lecteur" data-theme="dark" style={{ "--tint": cover.tint } as CSSProperties}>
      <div className={styles.progress} aria-hidden="true">
        <span style={{ width: `${done}%` }} />
      </div>
      <button type="button" className={styles.open} onClick={onExpand}>
        <CoverArt cover={cover} size="s" eager className={styles.art} />
        <span className={styles.text}>
          <strong>{title}</strong>
          <span>{detail}</span>
        </span>
        <span className="sr-only">. Ouvrir le lecteur</span>
      </button>
      {/* Seulement à l'arrêt, et jamais à la place de Pause : deux touches rapides ne ferment rien. */}
      <IconButton label="Fermer la lecture" className={cx(styles.close, busy && styles.held)} onClick={onClose}>
        <CloseIcon />
      </IconButton>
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
