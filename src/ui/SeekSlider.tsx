import { useRef, useState, type CSSProperties } from "react";
import { cx } from "./cx";
import { formatTime, speakTime } from "./format";
import styles from "./SeekSlider.module.css";

interface SeekSliderProps {
  position: number;
  /** `null` : fichier pas encore chargé, le curseur est inactif. */
  duration: number | null;
  onSeek: (seconds: number) => void;
  /** Temps de part et d'autre du curseur, plutôt qu'en dessous. */
  inline?: boolean;
}

/** Curseur natif. Pendant un glissement, le son n'est déplacé qu'au relâchement. */
export function SeekSlider({ position, duration, onSeek, inline = false }: SeekSliderProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const dragging = useRef(false);
  const max = duration === null ? 0 : Math.floor(duration);
  const value = Math.min(draft ?? Math.floor(position), max);

  function release() {
    dragging.current = false;
    if (draft !== null) onSeek(draft);
    setDraft(null);
  }

  return (
    <div className={cx(styles.seek, inline && styles.inline)}>
      <input
        type="range"
        className={styles.range}
        style={{ "--done": `${max > 0 ? (value / max) * 100 : 0}%` } as CSSProperties}
        min={0}
        max={max}
        step={1}
        value={value}
        disabled={duration === null}
        aria-label="Position dans le chapitre"
        aria-valuetext={duration === null ? "Chargement" : `${speakTime(value)} sur ${speakTime(max)}`}
        onPointerDown={() => {
          dragging.current = true;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onChange={(event) => {
          const next = Number(event.currentTarget.value);
          if (dragging.current) setDraft(next);
          else onSeek(next);
        }}
      />
      <span className={styles.elapsed} aria-hidden="true">
        {formatTime(value)}
      </span>
      <span className={styles.total} aria-hidden="true">
        {formatTime(duration)}
      </span>
    </div>
  );
}
