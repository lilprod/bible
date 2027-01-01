import { useEffect, useRef, useState, type ReactNode } from "react";
import { passageLabel, passageText, pickVerse, useVerses, type VerseRange } from "../app/verses";
import { catalog, chapterCover } from "../data";
import type { ChapterRef } from "../types";
import { Button, ChevronDownIcon, CloseIcon, Dialog, ExpandIcon, IconButton, ShareIcon } from "../ui";
import styles from "./ChapterText.module.css";
import { ShareCard } from "./ShareCard";

/** Versets visibles dans le lecteur, avant d'agrandir. */
const PREVIEW = 4;

interface ChapterTextProps {
  current: ChapterRef;
  /** Le grand lecteur est ouvert. */
  open: boolean;
  /** Commandes de lecture, gardées sous le texte agrandi. */
  transport: ReactNode;
}

/** Texte du chapitre écouté : un extrait dans le lecteur, puis tout le chapitre en grand, où l'on choisit des versets. */
export function ChapterText({ current, open, transport }: ChapterTextProps) {
  const key = catalog.toKey(current);
  const label = catalog.label(current);
  const cover = chapterCover(current);
  const { text, retry } = useVerses(current, open);
  const [reading, setReading] = useState(false);
  const [range, setRange] = useState<VerseRange | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shown, setShown] = useState(key);
  const title = useRef<HTMLHeadingElement>(null);

  // « Retour » ferme tout le lecteur ; un nouveau chapitre remplace le choix fait dans l'ancien.
  if (!open && reading) setReading(false);
  if (range !== null && (!open || !reading || shown !== key)) {
    setRange(null);
    setSharing(false);
  }
  if (shown !== key) setShown(key);

  useEffect(() => {
    title.current?.closest("dialog")?.scrollTo(0, 0);
  }, [key]);

  const verses = typeof text === "string" ? null : text;
  const passage = range && verses ? passageLabel(current, verses, range) : "";
  const state =
    text === "loading" ? (
      <p>Chargement du texte</p>
    ) : text === "error" ? (
      <>
        <p>Le texte de ce chapitre n’a pas pu être chargé.</p>
        <Button onClick={retry}>Réessayer</Button>
      </>
    ) : null;

  return (
    <section className={styles.panel} aria-labelledby="texte-du-chapitre">
      <div className={styles.head}>
        <h3 id="texte-du-chapitre">Texte</h3>
        <IconButton label="Choisir un verset à partager" aria-haspopup="dialog" className={styles.round} disabled={!verses} onClick={() => setReading(true)}>
          <ShareIcon />
        </IconButton>
        <IconButton label="Agrandir le texte" aria-haspopup="dialog" className={styles.round} disabled={!verses} onClick={() => setReading(true)}>
          <ExpandIcon />
        </IconButton>
      </div>
      {state}
      {verses && (
        <>
          <ol className={styles.extract}>
            {verses.slice(0, PREVIEW).map(([number, words]) => (
              <li key={number}>{words}</li>
            ))}
          </ol>
          <Button onClick={() => setReading(true)}>Lire tout le chapitre</Button>
        </>
      )}

      <Dialog open={open && reading} onClose={() => setReading(false)} shape="full" label={`Texte de ${label}`} tint={cover.tint}>
        <div className={styles.reader}>
          <header className={styles.bar}>
            <IconButton label="Réduire le texte" onClick={() => setReading(false)}>
              <ChevronDownIcon size={28} />
            </IconButton>
            <h2 ref={title}>{label}</h2>
          </header>
          <div className={styles.page}>
            {state}
            {verses && (
              <>
                <p className={styles.hint}>Touchez un verset pour le partager.</p>
                <ol className={styles.verses}>
                  {verses.map(([number, words], index) => (
                      <li key={`${key}/${number}`}>
                        <button
                          type="button"
                          className={styles.verse}
                          aria-pressed={range !== null && index >= range.from && index <= range.to}
                          onClick={() => setRange(pickVerse(range, index))}
                        >
                          <span className={styles.number}>{number}</span> {words}
                        </button>
                      </li>
                  ))}
                </ol>
              </>
            )}
          </div>
          <div className={styles.foot}>
            {range && verses ? (
              <div className={styles.picked}>
                <Button variant="primary" icon={<ShareIcon />} aria-haspopup="dialog" onClick={() => setSharing(true)}>
                  Partager {passage}
                </Button>
                <IconButton label="Annuler le choix" onClick={() => setRange(null)}>
                  <CloseIcon />
                </IconButton>
              </div>
            ) : (
              transport
            )}
          </div>
        </div>
        <ShareCard
          content={sharing && range && verses ? { label: passage, text: passageText(verses, range), cover } : null}
          onClose={() => setSharing(false)}
        />
      </Dialog>
    </section>
  );
}
