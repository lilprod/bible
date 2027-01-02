import { useId, useSyncExternalStore } from "react";
import { changeReading, reading, SIZES, textSize, TONES } from "../app/reading";
import { Button, Dialog } from "../ui";
import panel from "./AppearancePanel.module.css";
import styles from "./ReadingSettings.module.css";

/** Taille des lettres et fond du texte. Le choix s'applique tout de suite, et se garde. */
export function ReadingSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { size, tone } = useSyncExternalStore(reading.subscribe, reading.get);
  const id = useId();
  return (
    <Dialog open={open} onClose={onClose} labelledBy={id}>
      <h2 id={id} className={styles.title} tabIndex={-1}>
        Réglages de lecture
      </h2>
      <p className={styles.sample} data-tone={tone} style={{ fontSize: textSize(size) }} aria-hidden="true">
        Que la lumière soit{"\u00a0"}!
      </p>
      <fieldset className={panel.group}>
        <legend>Taille du texte</legend>
        <div className={styles.sizes}>
          {SIZES.map((item) => (
            <label key={item.id} className={panel.theme}>
              <input type="radio" name={`${id}-taille`} checked={item.id === size} onChange={() => changeReading({ size: item.id })} />
              <span className={styles.letter} style={{ fontSize: `${item.rem}rem` }} aria-hidden="true">
                A
              </span>
              {item.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className={panel.group}>
        <legend>Fond</legend>
        <div className={panel.themes}>
          {TONES.map((item) => (
            <label key={item.id} className={panel.theme}>
              <input type="radio" name={`${id}-fond`} checked={item.id === tone} onChange={() => changeReading({ tone: item.id })} />
              <span className={styles.tone} data-tone={item.id} />
              {item.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Button wide onClick={onClose}>
        Fermer
      </Button>
    </Dialog>
  );
}
