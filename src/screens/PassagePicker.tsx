import { useId, useState } from "react";
import { player } from "../app/services";
import { catalog } from "../data";
import type { ChapterRef } from "../types";
import { Dialog } from "../ui";
import styles from "./PassagePicker.module.css";

const TESTAMENTS = [
  { name: "Ancien Testament", books: catalog.books.filter((book) => book.testament === "ancien") },
  { name: "Nouveau Testament", books: catalog.books.filter((book) => book.testament === "nouveau") },
];

interface PassagePickerProps {
  open: boolean;
  current: ChapterRef;
  onClose: () => void;
}

/** Changer de livre ou de chapitre sans quitter le texte. Le son suit : il continue, ou reste en pause. */
export function PassagePicker({ open, current, onClose }: PassagePickerProps) {
  const id = useId();
  const [shown, setShown] = useState(open);
  const [chosen, setChosen] = useState(current.book);
  if (shown !== open) {
    setShown(open);
    if (open) setChosen(current.book);
  }
  const book = catalog.book(chosen);
  return (
    <Dialog open={open} onClose={onClose} labelledBy={id}>
      <h2 id={id} className={styles.title} tabIndex={-1}>
        Choisir un chapitre
      </h2>
      <label className={styles.field}>
        Livre
        <select value={chosen} onChange={(event) => setChosen(Number(event.target.value))}>
          {TESTAMENTS.map(({ name, books }) => (
            <optgroup key={name} label={name}>
              {books.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <ul className={styles.chapters}>
        {open &&
          book?.sizes.map((_, index) => {
            const chapter = index + 1;
            const here = chosen === current.book && chapter === current.chapter;
            return (
              <li key={chapter}>
                <button
                  type="button"
                  aria-label={`${book.name} ${chapter}`}
                  aria-current={here ? "true" : undefined}
                  onClick={() => {
                    // Directement dans le geste : le téléphone refuse sinon le son.
                    player.goTo({ book: chosen, chapter });
                    onClose();
                  }}
                >
                  {chapter}
                </button>
              </li>
            );
          })}
      </ul>
    </Dialog>
  );
}
