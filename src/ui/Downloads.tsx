import type { ReactNode } from "react";
import { bookCover } from "../data";
import type { Book, PauseReason } from "../types";
import { Button } from "./Button";
import { CoverArt } from "./CoverArt";
import styles from "./Downloads.module.css";
import { FAILURE_TEXT, formatBytes, PAUSE_TEXT, plural } from "./format";
import { DownloadIcon } from "./icons";
import type { BookOffline } from "./offline";
import { StatusLabel } from "./Status";

interface ProgressBarProps {
  /** De 0 à 1. */
  value: number;
  label: string;
}

export function ProgressBar({ value, label }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={styles.bar} role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

export interface BookDownloadActions {
  onDownload: () => void;
  onCancel: () => void;
  onRetry: () => void;
  /** Ouvrir d'abord un `ConfirmDialog`. */
  onRemove: () => void;
}

interface DownloadButtonProps extends BookDownloadActions {
  book: Book;
  offline: BookOffline;
  /** Pause de toute la file. */
  paused: PauseReason | null;
  online: boolean;
  /** Lève la pause demandée par l'utilisateur. */
  onResume?: (() => void) | undefined;
}

function progressText(offline: BookOffline): string {
  return `${offline.readyChapters} sur ${plural(offline.totalChapters, "chapitre")}`;
}

/** Téléchargement d'un livre, dans tous ses états. La taille est annoncée avant. */
export function DownloadButton({ book, offline, paused, online, onDownload, onCancel, onRetry, onRemove, onResume }: DownloadButtonProps) {
  const { status, failure, receivedBytes, totalBytes } = offline;

  if (status === "online" || status === "partial") {
    return (
      <div className={styles.control}>
        <Button wide icon={<DownloadIcon />} className={styles.tall} disabled={!online} onClick={onDownload}>
          Télécharger, {formatBytes(totalBytes - receivedBytes)}
        </Button>
        <p className={styles.help}>
          {!online
            ? "Reconnectez-vous pour télécharger ce livre."
            : status === "partial"
              ? `Déjà sur cet appareil : ${progressText(offline)}.`
              : "Pour l’écouter ensuite sans connexion."}
        </p>
      </div>
    );
  }
  if (status === "ready") {
    return (
      <div className={styles.line}>
        <StatusLabel status="ready">{`Disponible hors ligne, ${formatBytes(totalBytes)}`}</StatusLabel>
        <Button variant="quiet" aria-label={`Supprimer ${book.name} de cet appareil`} onClick={onRemove}>
          Supprimer
        </Button>
      </div>
    );
  }
  if (status === "failed") {
    return (
      <div className={styles.control}>
        <StatusLabel status="failed" />
        <p className={styles.help}>{FAILURE_TEXT[failure ?? "server"]}</p>
        <div className={styles.choices}>
          <Button onClick={onRetry} disabled={!online}>
            Réessayer
          </Button>
          {offline.readyChapters > 0 && (
            <Button variant="quiet" aria-label={`Supprimer ${book.name} de cet appareil`} onClick={onRemove}>
              Supprimer
            </Button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.control}>
      <div className={styles.line}>
        <StatusLabel status="downloading" progress={receivedBytes / totalBytes}>
          {paused !== null ? PAUSE_TEXT[paused] : status === "queued" ? "En attente" : progressText(offline)}
        </StatusLabel>
        <Button variant="quiet" aria-label={`Annuler le téléchargement de ${book.name}`} onClick={onCancel}>
          Annuler
        </Button>
      </div>
      <ProgressBar value={receivedBytes / totalBytes} label={`Téléchargement de ${book.name}`} />
      {paused === "user" && onResume && <Button onClick={onResume}>Reprendre</Button>}
    </div>
  );
}

interface DownloadRowProps extends Omit<DownloadButtonProps, "onDownload" | "online"> {
  onOpen: () => void;
  onDownload?: () => void;
}

/** Un livre dans l'onglet Téléchargements. */
export function DownloadRow({ book, offline, paused, onOpen, onCancel, onRetry, onRemove }: DownloadRowProps) {
  const { status, failure, receivedBytes, totalBytes } = offline;
  const active = status === "downloading" || status === "queued";
  const text =
    status === "failed"
      ? FAILURE_TEXT[failure ?? "server"]
      : active && paused !== null
        ? PAUSE_TEXT[paused]
        : status === "downloading"
          ? `${progressText(offline)}, ${formatBytes(receivedBytes)} sur ${formatBytes(totalBytes)}`
          : status === "queued"
            ? `En attente, ${formatBytes(totalBytes)}`
            : status === "partial"
              ? `${progressText(offline)}, ${formatBytes(receivedBytes)}`
              : formatBytes(totalBytes);
  return (
    <li className={styles.row}>
      <CoverArt cover={bookCover(book.id)} size="s" className={styles.art} />
      <button type="button" className={styles.name} onClick={onOpen}>
        {book.name}
      </button>
      <div className={styles.state}>
        <StatusLabel status={status} progress={receivedBytes / totalBytes} size={18}>
          {text}
        </StatusLabel>
      </div>
      {status === "downloading" && (
        <div className={styles.rowBar}>
          <ProgressBar value={receivedBytes / totalBytes} label={`Téléchargement de ${book.name}`} />
        </div>
      )}
      <div className={styles.action}>
        {active ? (
          <Button variant="quiet" aria-label={`Annuler le téléchargement de ${book.name}`} onClick={onCancel}>
            Annuler
          </Button>
        ) : status === "failed" ? (
          <>
            <Button variant="quiet" aria-label={`Réessayer le téléchargement de ${book.name}`} onClick={onRetry}>
              Réessayer
            </Button>
            {offline.readyChapters > 0 && (
              <Button variant="quiet" aria-label={`Supprimer ${book.name} de cet appareil`} onClick={onRemove}>
                Supprimer
              </Button>
            )}
          </>
        ) : (
          <Button variant="quiet" aria-label={`Supprimer ${book.name} de cet appareil`} onClick={onRemove}>
            Supprimer
          </Button>
        )}
      </div>
    </li>
  );
}

export function DownloadList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

interface StorageGaugeProps {
  audioBytes: number;
  /** `null` si le navigateur ne donne pas l'estimation : la barre disparaît, le chiffre reste. */
  availableBytes: number | null;
}

export function StorageGauge({ audioBytes, availableBytes }: StorageGaugeProps) {
  const share = availableBytes === null ? null : audioBytes / Math.max(1, audioBytes + availableBytes);
  return (
    <div className={styles.gauge}>
      <p className={styles.used}>
        <strong>{formatBytes(audioBytes)}</strong> utilisés sur cet appareil
      </p>
      {share !== null && (
        <>
          <div className={styles.space} aria-hidden="true">
            <span style={{ width: `${share * 100}%` }} />
          </div>
          <p className={styles.help}>Encore {formatBytes(availableBytes ?? 0)} de libre pour l’application</p>
        </>
      )}
    </div>
  );
}
