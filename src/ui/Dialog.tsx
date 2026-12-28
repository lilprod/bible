import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Dialog.module.css";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Identifiant du titre visible, ou nom direct. */
  labelledBy?: string | undefined;
  label?: string | undefined;
  /** `sheet` : feuille basse sur mobile, fenêtre centrée sur ordinateur. `full` : plein écran. */
  shape?: "sheet" | "full";
  children: ReactNode;
}

/** Élément dialog natif : focus retenu, touche Échap et retour du focus gérés par le navigateur. */
export function Dialog({ open, onClose, labelledBy, label, shape = "sheet", children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cx(styles.dialog, styles[shape])}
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
