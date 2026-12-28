import type { Book, PlaybackRate, PlayerSnapshot, SleepTimer } from "../types";
import { useState, type ReactNode } from "react";
import { IconButton } from "./Button";
import { RatePicker, SleepTimerPicker, type SleepLeft } from "./Choices";
import { Dialog } from "./Dialog";
import { ErrorMessage } from "./Messages";
import { FitTitle } from "./FitTitle";
import { formatRate, PLAYER_ERROR_TEXT } from "./format";
import styles from "./FullPlayer.module.css";
import { BookmarkIcon, ChainIcon, ChevronDownIcon, SpeedIcon, StarIcon, StopIcon, TimerIcon } from "./icons";
import { BookRelief } from "./Relief";
import { SeekSlider } from "./SeekSlider";
import { StatusLabel, type ShownStatus } from "./Status";
import { Transport, type PlayerActions } from "./Transport";

interface FullPlayerProps {
  open: boolean;
  onClose: () => void;
  book: Book;
  snapshot: PlayerSnapshot;
  /** État du chapitre en cours sur l'appareil. */
  offline: ShownStatus;
  favorite: boolean;
  sleepLeft: SleepLeft;
  hasPrevious: boolean;
  hasNext: boolean;
  actions: PlayerActions;
  /** Bouton du message d'erreur, s'il y a quelque chose à faire. */
  errorAction?: { actionLabel: string; onAction: () => void } | null;
  onToggleFavorite: () => void;
  /** Garde l'instant en cours. */
  onBookmark: () => void;
  onRate: (rate: PlaybackRate) => void;
  onAutoAdvance: (enabled: boolean) => void;
  onSleepTimer: (timer: SleepTimer | null) => void;
  /** Coupe le son et ferme le lecteur. */
  onStop: () => void;
  /** Dialogue posé sur le lecteur. */
  children?: ReactNode;
}

export function FullPlayer(props: FullPlayerProps) {
  const { open, onClose, book, snapshot, offline, favorite, sleepLeft, hasPrevious, hasNext, actions } = props;
  const [picker, setPicker] = useState<"rate" | "timer" | null>(null);
  // « Retour » ferme le lecteur sans passer par le dialogue ouvert dessus : resté modal, il bloquerait tout.
  if (!open && picker !== null) setPicker(null);
  const { current, status, error, positionSeconds, durationSeconds, rate, autoAdvance } = snapshot;
  const timerText = sleepLeft === null ? "Non" : sleepLeft === "end-of-chapter" ? "Fin du chapitre" : `Dans ${sleepLeft}\u00a0min`;

  return (
    <Dialog open={open} onClose={onClose} shape="full" label="Lecteur">
      <div className={styles.player}>
        <header className={styles.top}>
          <IconButton label="Réduire le lecteur" onClick={onClose}>
            <ChevronDownIcon size={28} />
          </IconButton>
          <div className={styles.keep}>
            <button type="button" className={styles.favorite} aria-haspopup="dialog" onClick={props.onBookmark}>
              <BookmarkIcon />
              <span>Marquer</span>
            </button>
            <button type="button" className={styles.favorite} aria-pressed={favorite} onClick={props.onToggleFavorite}>
              <StarIcon filled={favorite} />
              <span>Favori</span>
            </button>
          </div>
        </header>

        <div className={styles.main}>
          <div className={styles.relief}>
            <BookRelief book={book} chapter={current.chapter} size={error === null ? "l" : "s"} />
          </div>
          <div className={styles.title}>
            <FitTitle as="h2">{`${book.name} ${current.chapter}`}</FitTitle>
            <div className={styles.meta}>
              <p>
                Chapitre {current.chapter} sur {book.sizes.length}
              </p>
              <StatusLabel status={offline} />
            </div>
          </div>
          {error !== null && (
            <ErrorMessage {...PLAYER_ERROR_TEXT[error]} {...props.errorAction} />
          )}
        </div>

        <div className={styles.controls}>
          <SeekSlider position={positionSeconds} duration={durationSeconds} onSeek={actions.onSeek} />
          <div className={styles.deck}>
            <Transport status={status} hasPrevious={hasPrevious} hasNext={hasNext} actions={actions} />
            <div className={styles.options}>
              <button type="button" className={styles.option} aria-haspopup="dialog" onClick={() => setPicker("rate")}>
                <SpeedIcon />
                <span className={styles.optionName}>Vitesse</span>
                <span className={styles.optionValue}>{formatRate(rate)}</span>
              </button>
              <button type="button" className={styles.option} aria-haspopup="dialog" onClick={() => setPicker("timer")}>
                <TimerIcon />
                <span className={styles.optionName}>Minuterie</span>
                <span className={styles.optionValue}>{timerText}</span>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={autoAdvance}
                className={styles.option}
                onClick={() => props.onAutoAdvance(!autoAdvance)}
              >
                <ChainIcon />
                <span className={styles.optionName}>Enchaîner</span>
                <span className={styles.optionValue} aria-hidden="true">
                  {autoAdvance ? "Oui" : "Non"}
                </span>
              </button>
              <button type="button" className={styles.option} onClick={props.onStop}>
                <StopIcon />
                <span className={styles.optionName}>Arrêter</span>
                <span className={styles.optionValue}>l’écoute</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <RatePicker open={open && picker === "rate"} rate={rate} onChoose={props.onRate} onClose={() => setPicker(null)} />
      <SleepTimerPicker open={open && picker === "timer"} left={sleepLeft} chosen={snapshot.sleepTimer} onChoose={props.onSleepTimer} onClose={() => setPicker(null)} />
      {props.children}
    </Dialog>
  );
}
