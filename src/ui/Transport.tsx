import type { PlayerSnapshot } from "../types";
import { IconButton } from "./Button";
import { cx } from "./cx";
import { NextIcon, PauseIcon, PlayIcon, PreviousIcon } from "./icons";
import styles from "./Transport.module.css";

/** Rappels du lecteur, à brancher sur `Player`. `play` doit être appelé dans le geste lui-même. */
export interface PlayerActions {
  onPlay: () => void;
  onPause: () => void;
  onRetry: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSkip: (seconds: -15 | 15) => void;
  onSeek: (seconds: number) => void;
}

interface PlayButtonProps {
  status: PlayerSnapshot["status"];
  size?: "s" | "l";
  onPlay: () => void;
  onPause: () => void;
}

export function PlayButton({ status, size = "s", onPlay, onPause }: PlayButtonProps) {
  const active = status === "playing" || status === "loading";
  const label = status === "loading" ? "Chargement, mettre en pause" : active ? "Pause" : "Lire";
  const icon = size === "l" ? 36 : 24;
  return (
    <IconButton
      label={label}
      className={cx(styles.play, styles[size], status === "loading" && styles.loading)}
      onClick={active ? onPause : onPlay}
    >
      {active ? <PauseIcon size={icon} /> : <PlayIcon size={icon} />}
    </IconButton>
  );
}

interface TransportProps {
  status: PlayerSnapshot["status"];
  hasPrevious: boolean;
  hasNext: boolean;
  actions: PlayerActions;
  size?: "s" | "l";
}

export function Transport({ status, hasPrevious, hasNext, actions, size = "l" }: TransportProps) {
  const icon = size === "l" ? 28 : 22;
  return (
    <div className={cx(styles.transport, size === "l" && styles.large)} role="group" aria-label="Commandes de lecture">
      <IconButton label="Chapitre précédent" disabled={!hasPrevious} onClick={actions.onPrevious}>
        <PreviousIcon size={icon} />
      </IconButton>
      <IconButton label="Reculer de 15 secondes" className={styles.skip} onClick={() => actions.onSkip(-15)}>
        {/* Signe et unité viennent du style : le seul texte, « 15 », figure dans le nom du bouton. */}
        <span className={styles.back}>15</span>
        <small className={styles.unit} />
      </IconButton>
      <PlayButton status={status} size={size} onPlay={actions.onPlay} onPause={actions.onPause} />
      <IconButton label="Avancer de 15 secondes" className={styles.skip} onClick={() => actions.onSkip(15)}>
        <span className={styles.forward}>15</span>
        <small className={styles.unit} />
      </IconButton>
      <IconButton label="Chapitre suivant" disabled={!hasNext} onClick={actions.onNext}>
        <NextIcon size={icon} />
      </IconButton>
    </div>
  );
}
