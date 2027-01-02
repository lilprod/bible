import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Dialog.module.css";
import { useSwipeToClose } from "./swipe";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Identifiant du titre visible, ou nom direct. */
  labelledBy?: string | undefined;
  label?: string | undefined;
  /** `sheet` : feuille basse sur mobile, fenêtre centrée sur ordinateur. `full` : plein écran. `side` : volet à gauche. */
  shape?: "sheet" | "full" | "side";
  /** Toujours sombre, avec cette couleur en haut. */
  tint?: string | undefined;
  children: ReactNode;
}

/** Élément dialog natif : focus retenu, touche Échap et retour du focus gérés par le navigateur. */
export function Dialog({ open, onClose, labelledBy, label, shape = "sheet", tint, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Reste d'une fermeture au doigt.
    dialog.style.transform = "";
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Au-delà de 40rem, la feuille devient une fenêtre centrée : le geste n'y a pas de sens.
  useSwipeToClose(ref, () => shape === "full" || (shape === "sheet" && matchMedia("(max-width: 39.99rem)").matches), onClose);

  return (
    <dialog
      ref={ref}
      className={cx(styles.dialog, styles[shape])}
      data-theme={tint && "dark"}
      style={tint ? ({ "--tint": tint } as CSSProperties) : undefined}
      aria-labelledby={labelledBy}
      aria-label={label}
      onCancel={(event) => {
        // L'événement d'un dialogue imbriqué ne doit pas fermer celui du dessous.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // Le navigateur peut fermer sans « cancel » (Échap répété) : prévenir l'appelant.
      onClose={(event) => {
        if (event.target === event.currentTarget && open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.body}>{children}</div>
    </dialog>
  );
}
