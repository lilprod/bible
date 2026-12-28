import { useState, useSyncExternalStore } from "react";
import { InstallGuide, installer } from "../install";
import { Button } from "../ui";
import styles from "./screens.module.css";

const DISMISSED_KEY = "bible-audio-installation";

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "non";
  } catch {
    return false;
  }
}

let dismissedNow = false;

/** Proposition d'installation : au bas de la page, refermable, absente une fois installée. */
export function InstallOffer() {
  const { installed, method } = useSyncExternalStore(installer.subscribe, installer.getSnapshot);
  const [dismissed, setDismissed] = useState(() => dismissedNow || readDismissed());
  const [guide, setGuide] = useState(false);
  if (installed || dismissed) return null;
  return (
    <aside className={styles.offer} aria-label="Installer l’application">
      <p>Installez Bible audio pour l’ouvrir depuis votre écran d’accueil et mieux garder vos livres.</p>
      <div className={styles.actions}>
        <Button
          onClick={() => {
            // Dans le geste : le navigateur refuse l'invite sinon.
            if (method === "prompt") void installer.install();
            else setGuide(true);
          }}
        >
          Installer
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            dismissedNow = true;
            setDismissed(true);
            try {
              localStorage.setItem(DISMISSED_KEY, "non");
            } catch {
              // Sans stockage, le choix vaut pour cette ouverture.
            }
            document.getElementById("contenu")?.focus({ preventScroll: true });
          }}
        >
          Non merci
        </Button>
      </div>
      <InstallGuide open={guide} method={method} onClose={() => setGuide(false)} />
    </aside>
  );
}
