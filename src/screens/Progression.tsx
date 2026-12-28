import { useState, useSyncExternalStore } from "react";
import { canMark, markHeard, planChoice } from "../app/plans";
import { clearListened, listenedIn, progress } from "../app/progress";
import { catalog } from "../data";
import type { Book } from "../types";
import { Button, ConfirmDialog, formatCount, formatDuration, plural, ProgressBar } from "../ui";
import styles from "./Progression.module.css";

export const useProgress = () => useSyncExternalStore(progress.subscribe, progress.get);

/** Avancement dans toute la Bible, dès le premier chapitre écouté. */
export function BibleProgress() {
  const heard = useProgress();
  let count = 0;
  let seconds = 0;
  for (const key of Object.keys(heard)) {
    const ref = catalog.parseKey(key);
    if (!ref) continue;
    count += 1;
    seconds += catalog.durationOf(ref);
  }
  if (count === 0) return null;
  return (
    <div className={styles.bible}>
      <p>
        <strong>{plural(count, "chapitre")}</strong> {count > 1 ? "écoutés" : "écouté"} sur {formatCount(catalog.totalChapters)}, soit{" "}
        {formatDuration(seconds)}
      </p>
      <ProgressBar value={count / catalog.totalChapters} label="Bible écoutée" />
    </div>
  );
}

/** Avancement dans un livre, avec de quoi le corriger. */
export function BookProgress({ book }: { book: Book }) {
  const heard = useProgress();
  const plan = useSyncExternalStore(planChoice.subscribe, planChoice.get);
  const count = listenedIn(book.id, heard);
  const [asking, setAsking] = useState(false);
  const total = book.sizes.length;
  const refs = catalog.chaptersOf(book.id);
  return (
    <div className={styles.book}>
      <p>{count === total ? "Livre écouté en entier" : `Chapitres écoutés : ${count} sur ${total}`}</p>
      <div className={styles.buttons}>
        {canMark(refs, heard, plan) && (
          <Button variant="quiet" onClick={() => markHeard(refs)}>
            Tout marquer comme écouté
          </Button>
        )}
        {count > 0 && (
          <Button variant="quiet" onClick={() => setAsking(true)}>
            Remettre à zéro
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={asking}
        title={`Remettre ${book.name} à zéro ?`}
        text="Ses chapitres ne seront plus notés comme écoutés, y compris dans votre plan. Les MP3 et les favoris sont gardés."
        confirmLabel="Remettre à zéro"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          clearListened(refs);
        }}
      />
    </div>
  );
}
