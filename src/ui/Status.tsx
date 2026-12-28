import type { ChapterDownload } from "../types";
import { cx } from "./cx";
import { AlertIcon, OnlineIcon, ProgressRing, ReadyIcon, WaitingIcon } from "./icons";
import type { BookOffline } from "./offline";
import styles from "./Status.module.css";

export type ShownStatus = BookOffline["status"];

const TEXT: Readonly<Record<ShownStatus, string>> = {
  online: "En ligne seulement",
  partial: "Téléchargé en partie",
  queued: "En attente",
  downloading: "Téléchargement en cours",
  ready: "Disponible hors ligne",
  failed: "Échec du téléchargement",
};

export function statusText(status: ShownStatus): string {
  return TEXT[status];
}

export function chapterStatus(download: ChapterDownload | undefined): ShownStatus {
  return download?.status ?? "online";
}

interface StatusIconProps {
  status: ShownStatus;
  /** De 0 à 1, pour l'anneau. */
  progress?: number | undefined;
  size?: number | undefined;
}

/** Chaque état a sa forme : nuage, horloge, anneau, coche pleine, triangle. */
export function StatusIcon({ status, progress = 0, size = 20 }: StatusIconProps) {
  switch (status) {
    case "ready":
      return <ReadyIcon size={size} />;
    case "partial":
    case "downloading":
      return <ProgressRing value={progress} size={size} />;
    case "queued":
      return <WaitingIcon size={size} />;
    case "failed":
      return <AlertIcon size={size} />;
    case "online":
      return <OnlineIcon size={size} />;
  }
}

interface StatusLabelProps extends StatusIconProps {
  /** Remplace le texte par défaut : « 12 chapitres sur 21 ». */
  children?: string | undefined;
}

export function StatusLabel({ status, progress, size, children }: StatusLabelProps) {
  return (
    <span className={cx(styles.label, (status === "ready" || status === "failed") && styles.strong)}>
      <StatusIcon status={status} progress={progress} size={size} />
      <span>{children ?? TEXT[status]}</span>
    </span>
  );
}
