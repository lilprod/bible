import { useId, useState, useSyncExternalStore, type CSSProperties } from "react";
import { appearance, changeAppearance, MARKS, THEMES } from "../app/appearance";
import { Button, Dialog, Section } from "../ui";
import styles from "./AppearancePanel.module.css";

/** Aperçu : le filtre choisi et le chapitre en cours portent la couleur du repère. */
const SAMPLE = [2, 3, 4];

/** Réglage des couleurs, appliqué tout de suite : la page et l'aperçu changent sous les yeux. */
export function AppearancePanel() {
  const { theme, mark } = useSyncExternalStore(appearance.subscribe, appearance.get);
  const [open, setOpen] = useState(false);
  const id = useId();
  const themeName = THEMES.find((item) => item.id === theme)?.name;
  const markName = MARKS.find((item) => item.id === mark)?.name;
  return (
    <>
      <Section
        title="Apparence"
        aside={
          <Button variant="quiet" onClick={() => setOpen(true)}>
            Modifier<span className="sr-only"> l’apparence</span>
          </Button>
        }
      >
        <p className={styles.summary}>
          <span className={styles.dot} /> Repère {markName?.toLowerCase()}, thème {themeName?.toLowerCase()}
        </p>
      </Section>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={id}>
        <h2 id={id} className={styles.title}>
          Apparence
        </h2>
        <div className={styles.preview} aria-hidden="true">
          <span className={styles.sampleOn}>Tout</span>
          {SAMPLE.map((chapter) => (
            <span key={chapter} className={chapter === 3 ? styles.sampleOn : styles.sample}>
              {chapter}
            </span>
          ))}
        </div>
        <fieldset className={styles.group}>
          <legend>Couleur du repère</legend>
          <div className={styles.marks}>
            {MARKS.map((item) => (
              <label key={item.id} className={styles.mark}>
                <input
                  type="radio"
                  name={`${id}-repere`}
                  checked={item.id === mark}
                  onChange={() => changeAppearance({ mark: item.id })}
                />
                <span className={styles.swatch} style={{ "--swatch": item.color } as CSSProperties} />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className={styles.group}>
          <legend>Thème</legend>
          <div className={styles.themes}>
            {THEMES.map((item) => (
              <label key={item.id} className={styles.theme}>
                <input
                  type="radio"
                  name={`${id}-theme`}
                  checked={item.id === theme}
                  onChange={() => changeAppearance({ theme: item.id })}
                />
                {item.name}
              </label>
            ))}
          </div>
          <p className={styles.note}>Automatique suit le réglage de votre appareil.</p>
        </fieldset>
        <Button wide onClick={() => setOpen(false)}>
          Fermer
        </Button>
      </Dialog>
    </>
  );
}
