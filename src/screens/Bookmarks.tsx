import { useId, useState, useSyncExternalStore } from "react";
import { bookmarks, NOTE_MAX, noteBookmark, removeBookmark, type Bookmark } from "../app/kept";
import { player } from "../app/services";
import { catalog } from "../data";
import { Button, Dialog, formatTime, PlayIcon, Section, speakTime } from "../ui";
import styles from "./Bookmarks.module.css";

const place = ({ ref, seconds }: Bookmark) => `${catalog.label(ref)}, à ${formatTime(seconds)}`;

interface BookmarkDialogProps {
  /** `null` : fermé. */
  bookmark: Bookmark | null;
  title: string;
  onClose: () => void;
}

/** Note facultative. L'instant est déjà enregistré : fermer ne perd rien. */
export function BookmarkDialog({ bookmark, title, onClose }: BookmarkDialogProps) {
  const id = useId();
  // Garde le contenu affiché pendant l'animation de fermeture.
  const [shown, setShown] = useState(bookmark);
  const [note, setNote] = useState("");
  if (bookmark !== null && bookmark.id !== shown?.id) {
    setShown(bookmark);
    setNote(bookmark.note);
  }
  const close = () => {
    if (bookmark !== null && note.trim() !== bookmark.note) noteBookmark(bookmark.id, note);
    setShown(null);
    onClose();
  };
  const remove = () => {
    if (bookmark !== null) removeBookmark(bookmark.id);
    setShown(null);
    onClose();
  };
  return (
    <Dialog open={bookmark !== null} onClose={close} labelledBy={id}>
      {/* Reçoit le focus à l'ouverture : le clavier du téléphone ne s'ouvre pas tout seul. */}
      <h2 id={id} className={styles.title} tabIndex={-1}>
        {title}
      </h2>
      <p className={styles.place}>{shown && place(shown)}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <label className={styles.field}>
          Note, si vous voulez
          <input type="text" value={note} maxLength={NOTE_MAX} enterKeyHint="done" autoComplete="off" onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className={styles.actions}>
          <Button onClick={remove}>Supprimer</Button>
          <Button type="submit" variant="primary" className={styles.confirm}>
            Terminé
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function BookmarkSection() {
  const all = useSyncExternalStore(bookmarks.subscribe, bookmarks.get);
  const [edited, setEdited] = useState<string | null>(null);
  const bookmark = all.find((item) => item.id === edited) ?? null;
  return (
    <>
      {all.length > 0 && (
        <Section title="Marque-pages">
          <ul className={styles.list}>
            {all.map((item) => (
              <li key={item.id}>
                {/* `open` reste directement dans le geste. */}
                <button type="button" className={styles.play} onClick={() => player.open(item.ref, item.seconds)}>
                  <PlayIcon size={20} />
                  <span className={styles.text}>
                    <span className={styles.name}>{item.note || place(item)}</span>
                    {item.note !== "" && <span className={styles.sub}>{place(item)}</span>}
                    <span className="sr-only">. Écouter à partir de {speakTime(item.seconds)}</span>
                  </span>
                </button>
                <Button variant="quiet" aria-label={`Modifier le marque-page ${place(item)}`} onClick={() => setEdited(item.id)}>
                  Modifier
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <BookmarkDialog bookmark={bookmark} title="Marque-page" onClose={() => setEdited(null)} />
    </>
  );
}
