import { aboutBook, chapterCover, coverCredit } from "../data";
import type { Book, PlaybackRate, PlayerSnapshot, SleepTimer } from "../types";
import { useState, type ReactNode } from "react";
import { Button, IconButton } from "./Button";
import { RatePicker, SleepTimerPicker, type SleepLeft } from "./Choices";
import { CoverArt } from "./CoverArt";
import { Dialog } from "./Dialog";
import { ErrorMessage } from "./Messages";
import { formatDuration, formatRate, PLAYER_ERROR_TEXT, plural } from "./format";
import styles from "./FullPlayer.module.css";
import { BookmarkIcon, ChainIcon, ChevronDownIcon, SpeedIcon, StarIcon, StopIcon, TimerIcon } from "./icons";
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
  /** Ouvre la page du livre. */
  onOpenBook: () => void;
  /** Texte du chapitre, sous les commandes. */
  text?: ReactNode;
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

  const cover = chapterCover(current);

  return (
    <Dialog open={open} onClose={onClose} shape="full" label="Lecteur" tint={cover.tint}>
      <div className={styles.player}>
        <header className={styles.top}>
          <IconButton label="Réduire le lecteur" onClick={onClose}>
            <ChevronDownIcon size={28} />
          </IconButton>
          <p className={styles.context}>{book.section}</p>
          <IconButton label="Marquer cet instant" aria-haspopup="dialog" onClick={props.onBookmark}>
            <BookmarkIcon size={26} />
          </IconButton>
        </header>

        <div className={styles.main}>
          <div className={styles.frame}>
            <CoverArt cover={cover} size="l" eager className={styles.art} />
          </div>
          {error !== null && <ErrorMessage {...PLAYER_ERROR_TEXT[error]} {...props.errorAction} />}
          <div className={styles.title}>
            <div className={styles.names}>
              <h2>{`${book.name} ${current.chapter}`}</h2>
              <div className={styles.meta}>
                <p>
                  Chapitre {current.chapter} sur {book.sizes.length}
                </p>
                <StatusLabel status={offline} size={18} />
              </div>
            </div>
            <IconButton label="Favori" aria-pressed={favorite} onClick={props.onToggleFavorite}>
              <StarIcon size={28} filled={favorite} />
            </IconButton>
          </div>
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
      {props.text}
      <section className={styles.about}>
        <h3>À propos de ce livre</h3>
        <p>{aboutBook(book.id)}</p>
        <p className={styles.facts}>
          {book.name}, {plural(book.sizes.length, "chapitre")}, {formatDuration(book.durations.reduce((a, b) => a + b, 0))}
        </p>
        <Button onClick={props.onOpenBook}>Voir les chapitres</Button>
        <p className={styles.credit}>Image : {coverCredit(cover)}. The Met, New York, domaine public.</p>
      </section>
      <RatePicker open={open && picker === "rate"} rate={rate} onChoose={props.onRate} onClose={() => setPicker(null)} />
      <SleepTimerPicker open={open && picker === "timer"} left={sleepLeft} chosen={snapshot.sleepTimer} onChoose={props.onSleepTimer} onClose={() => setPicker(null)} />
      {props.children}
    </Dialog>
  );
}
