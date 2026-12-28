import type { ReactNode } from "react";
import { Button, IconButton } from "./Button";
import { AlertIcon, CloseIcon, OfflineIcon } from "./icons";
import styles from "./Messages.module.css";

interface OfflineBannerProps {
  /** Chapitres écoutables sans connexion. */
  readyChapters: number;
}

/** Bandeau en haut de page. Il dit ce qui reste possible, pas seulement ce qui manque. */
export function OfflineBanner({ readyChapters }: OfflineBannerProps) {
  return (
    <div className={styles.banner} role="status">
      <OfflineIcon size={22} />
      <p>
        <strong>Vous êtes hors ligne.</strong>{" "}
        {readyChapters > 0 ? "Vos livres téléchargés restent disponibles." : "Reconnectez-vous pour écouter ou télécharger."}
      </p>
    </div>
  );
}

interface ErrorMessageProps {
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function ErrorMessage({ title, text, actionLabel, onAction }: ErrorMessageProps) {
  return (
    <div className={styles.error} role="alert">
      <AlertIcon />
      <div>
        <p className={styles.errorTitle}>{title}</p>
        <p className={styles.errorText}>{text}</p>
        {actionLabel !== undefined && onAction !== undefined && (
          <Button className={styles.errorAction} onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

interface NoticeProps extends Omit<ErrorMessageProps, "text"> {
  text?: string | undefined;
  onClose: () => void;
}

/** Message court posé sur le lecteur : visible sur tous les écrans, et toujours refermable. */
export function Notice({ title, text, actionLabel, onAction, onClose }: NoticeProps) {
  return (
    <div className={styles.notice} role="alert">
      <p>
        <strong>{title}</strong>
        {text !== undefined && <span>{text}</span>}
      </p>
      <IconButton label="Fermer le message" onClick={onClose}>
        <CloseIcon />
      </IconButton>
      {actionLabel !== undefined && onAction !== undefined && (
        <Button variant="quiet" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  text: string;
  /** Un bouton `primary`. */
  action?: ReactNode;
}

export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}
