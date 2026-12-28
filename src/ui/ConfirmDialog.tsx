import { useId } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import styles from "./ConfirmDialog.module.css";

interface ConfirmDialogProps {
  open: boolean;
  /** Question complète : « Supprimer Jean de cet appareil ? » */
  title: string;
  text: string;
  /** Verbe précis, jamais « OK » : « Supprimer ». */
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, text, confirmLabel, cancelLabel = "Annuler", onConfirm, onCancel }: ConfirmDialogProps) {
  const id = useId();
  return (
    <Dialog open={open} onClose={onCancel} labelledBy={id}>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>
        {/* Le choix sans conséquence vient en premier : il reçoit le focus. */}
        <Button onClick={onCancel}>{cancelLabel}</Button>
        <Button variant="primary" className={styles.confirm} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
