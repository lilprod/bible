import { useId, type ReactNode } from "react";
import { Button, Dialog } from "../ui";
import type { InstallMethod } from "./install";
import styles from "./InstallGuide.module.css";

interface InstallGuideProps {
  open: boolean;
  /** Méthode donnée par `installer.getSnapshot().method`. */
  method: InstallMethod;
  onClose: () => void;
  /** Avec la méthode `prompt`, ajoute le bouton qui lance l'invite native. */
  onInstall?: () => void;
}

/** Pictogramme de partage d'Apple, dessiné ici : boîte ouverte et flèche vers le haut. */
export function ShareGlyph() {
  return (
    <svg className={styles.glyph} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M8 9H6.5A1.5 1.5 0 0 0 5 10.5v8A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17.5 9H16" />
      <path d="M12 3v12M8.5 6.5 12 3l3.5 3.5" />
    </svg>
  );
}

/** Raison donnée à l'utilisateur, en une phrase. */
const WHY = "Installée, l’application garde mieux les livres téléchargés.";

function stepsFor(method: InstallMethod): ReactNode[] {
  switch (method) {
    case "ios":
      return [
        <>
          Touchez le bouton <ShareGlyph /> <strong>Partager</strong>. Si vous ne le voyez pas, touchez d’abord le bouton <strong>···</strong>.
        </>,
        <>
          Faites défiler le menu, puis touchez <strong>Sur l’écran d’accueil</strong>.
        </>,
        <>
          Touchez <strong>Ajouter</strong> en haut à droite.
        </>,
      ];
    case "mac-safari":
      return [
        <>
          Ouvrez le menu <strong>Fichier</strong>.
        </>,
        <>
          Choisissez <strong>Ajouter au Dock</strong>.
        </>,
      ];
    case "prompt":
      return [
        <>
          Confirmez <strong>Installer</strong> dans la fenêtre du navigateur.
        </>,
      ];
    case "manual":
      return [
        <>Ouvrez le menu de votre navigateur.</>,
        <>
          Choisissez <strong>Installer</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.
        </>,
      ];
  }
}

export function InstallGuide({ open, method, onClose, onInstall }: InstallGuideProps) {
  const id = useId();
  const steps = stepsFor(method);
  return (
    <Dialog open={open} onClose={onClose} labelledBy={id}>
      <h2 id={id} className={styles.title}>
        Installer Bible audio
      </h2>
      <p className={styles.why}>{WHY}</p>
      {(method === "ios" || method === "mac-safari") && (
        <p className={styles.why}>
          Installez-la avant de télécharger : ce que vous avez déjà dans Safari (livres, favoris, progression) ne passe pas dans l’application.
        </p>
      )}
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
      <div className={styles.actions}>
        <Button onClick={onClose}>Fermer</Button>
        {method === "prompt" && onInstall && (
          <Button variant="primary" onClick={onInstall}>
            Installer
          </Button>
        )}
      </div>
    </Dialog>
  );
}
