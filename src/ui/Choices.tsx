import { useId } from "react";
import { PLAYBACK_RATES, type PlaybackRate, type SleepTimer } from "../types";
import { Button } from "./Button";
import styles from "./Choices.module.css";
import { Dialog } from "./Dialog";
import { formatRate } from "./format";
import { CheckIcon } from "./icons";

interface Option<T> {
  value: T;
  label: string;
  note?: string;
}

interface ChoiceDialogProps<T> {
  open: boolean;
  title: string;
  intro?: string | undefined;
  options: readonly Option<T>[];
  /** Note sous le nom, pour des noms longs. */
  stacked?: boolean;
  value: T | null;
  onChoose: (value: T) => void;
  onClose: () => void;
}

/** Liste de choix : une touche applique et ferme. */
export function ChoiceDialog<T extends string | number>(props: ChoiceDialogProps<T>) {
  const { open, title, intro, options, stacked = false, value, onChoose, onClose } = props;
  const id = useId();
  return (
    <Dialog open={open} onClose={onClose} labelledBy={id}>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {intro !== undefined && <p className={styles.intro}>{intro}</p>}
      <ul className={styles.list}>
        {options.map((option) => (
          <li key={option.value}>
            <button
              type="button"
              className={styles.option}
              aria-pressed={option.value === value}
              onClick={() => {
                onChoose(option.value);
                onClose();
              }}
            >
              <span className={stacked ? styles.stacked : styles.inline}>
                <span>{option.label}</span>
                {option.note !== undefined && <span className={styles.note}>{option.note}</span>}
              </span>
              <span className={styles.check}>{option.value === value && <CheckIcon />}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button className={styles.close} onClick={onClose}>
        Fermer
      </Button>
    </Dialog>
  );
}

const RATE_NOTES: Readonly<Partial<Record<PlaybackRate, string>>> = { 0.8: "Plus lent", 1: "Normal", 2: "Deux fois plus vite" };

interface RatePickerProps {
  open: boolean;
  rate: PlaybackRate;
  onChoose: (rate: PlaybackRate) => void;
  onClose: () => void;
}

export function RatePicker({ open, rate, onChoose, onClose }: RatePickerProps) {
  const options = PLAYBACK_RATES.map((value) => {
    const note = RATE_NOTES[value];
    return { value, label: formatRate(value), ...(note === undefined ? {} : { note }) };
  });
  return <ChoiceDialog open={open} title="Vitesse de lecture" options={options} value={rate} onChoose={onChoose} onClose={onClose} />;
}

/** Temps restant avant l'arrêt, calculé par l'appelant depuis `sleepAt`. */
export type SleepLeft = number | "end-of-chapter" | null;

const TIMERS: readonly Option<SleepTimer | "off">[] = [
  { value: 15, label: "Dans 15 minutes" },
  { value: 30, label: "Dans 30 minutes" },
  { value: 45, label: "Dans 45 minutes" },
  { value: 60, label: "Dans 1 heure" },
  { value: "end-of-chapter", label: "À la fin du chapitre" },
];

interface SleepTimerPickerProps {
  open: boolean;
  /** Minutes restantes, « end-of-chapter », ou `null` si la minuterie est arrêtée. */
  left: SleepLeft;
  /** Option cochée. */
  chosen: SleepTimer | null;
  onChoose: (timer: SleepTimer | null) => void;
  onClose: () => void;
}

export function SleepTimerPicker({ open, left, chosen, onChoose, onClose }: SleepTimerPickerProps) {
  const options = left === null ? TIMERS : [...TIMERS, { value: "off" as const, label: "Désactiver la minuterie" }];
  return (
    <ChoiceDialog
      open={open}
      title="Arrêter la lecture"
      intro={typeof left === "number" ? `La lecture s’arrêtera dans ${left}\u00a0min.` : undefined}
      options={options}
      value={chosen}
      onChoose={(value) => onChoose(value === "off" ? null : value)}
      onClose={onClose}
    />
  );
}
