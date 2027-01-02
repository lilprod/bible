import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { highlight, highlightedIn, highlights, wantedPassage } from "../app/highlights";
import { reading as readingSettings, textSize } from "../app/reading";
import { passageLabel, passageText, pickVerse, useVerses, type VerseRange } from "../app/verses";
import { catalog, chapterCover } from "../data";
import type { ChapterRef } from "../types";
import { Button, ChevronDownIcon, CloseIcon, Dialog, cx, ExpandIcon, IconButton, ShareIcon, TextSizeIcon } from "../ui";
import styles from "./ChapterText.module.css";
import { PassagePicker } from "./PassagePicker";
import { ReadingSettings } from "./ReadingSettings";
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
  const [choosing, setChoosing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [message, setMessage] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const { size, tone } = useSyncExternalStore(readingSettings.subscribe, readingSettings.get);
  const marked = highlightedIn(useSyncExternalStore(highlights.subscribe, highlights.get), current);
  const wanted = useSyncExternalStore(wantedPassage.subscribe, wantedPassage.get);
  const [arrived, setArrived] = useState(wanted);

  // « Retour » ferme tout le lecteur ; un nouveau chapitre remplace le choix fait dans l'ancien.
  if (!open && reading) setReading(false);
  if (range !== null && (!open || !reading || shown !== key)) {
    setRange(null);
    setSharing(false);
  }
  if (shown !== key) {
    setShown(key);
    setMessage("");
  }
  if (!(open && reading) && (choosing || adjusting)) {
    setChoosing(false);
    setAdjusting(false);
  }
  const verses = typeof text === "string" ? null : text;
  // Passage demandé depuis la liste des versets surlignés : montré dès que le texte est là.
  if (wanted !== null && wanted !== arrived && open && verses && catalog.toKey(wanted.ref) === key) {
    setArrived(wanted);
    setReading(true);
    setRange(wanted.range);
  }

  useEffect(() => {
    title.current?.closest("dialog")?.scrollTo(0, 0);
  }, [key]);

  /** Le bouton touché disparaît avec le choix : le focus revient au verset. */
  const focusVerse = (place: number) => list.current?.querySelectorAll("button")[place]?.focus({ preventScroll: true });

  useEffect(() => {
    if (arrived === null) return;
    list.current?.querySelectorAll("button")[arrived.range.from]?.scrollIntoView({ block: "center" });
    wantedPassage.set(null);
  }, [arrived]);

  const allMarked = range !== null && Array.from({ length: range.to - range.from + 1 }, (_, index) => range.from + index).every((place) => marked.has(place));
  const clear = () => {
    if (range) focusVerse(range.from);
    setRange(null);
  };
  const mark = () => {
    if (!range || !verses) return;
    highlight(current, verses, range, !allMarked);
    setMessage(allMarked ? `${passage} n’est plus surligné.` : `${passage} surligné.`);
    clear();
  };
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
        <div className={cx(styles.reader, tone === "sombre" && styles.dark, tone === "clair" && styles.light)} style={{ "--reading": textSize(size) } as CSSProperties}>
          <header className={styles.bar}>
            <IconButton label="Réduire le texte" onClick={() => setReading(false)}>
              <ChevronDownIcon size={28} />
            </IconButton>
            <h2 ref={title}>
              <button type="button" className={styles.place} aria-haspopup="dialog" onClick={() => setChoosing(true)}>
                {label}
                <span className="sr-only">, changer de chapitre</span>
                <ChevronDownIcon size={18} />
              </button>
            </h2>
            <IconButton label="Réglages de lecture" aria-haspopup="dialog" onClick={() => setAdjusting(true)}>
              <TextSizeIcon size={26} />
            </IconButton>
          </header>
          <div className={styles.page}>
            {state}
            {verses && (
              <>
                <p className={styles.hint}>Touchez un verset pour le surligner ou le partager.</p>
                <ol ref={list} className={styles.verses}>
                  {verses.map(([number, words], index) => (
                      <li key={`${key}/${number}`}>
                        <button
                          type="button"
                          className={cx(styles.verse, marked.has(index) && styles.marked)}
                          aria-pressed={range !== null && index >= range.from && index <= range.to}
                          onClick={() => setRange(pickVerse(range, index))}
                        >
                          <span className={styles.number}>{number}</span> {words}
                          {marked.has(index) && <span className="sr-only">, surligné</span>}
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
                <p>{passage}</p>
                <IconButton label="Annuler le choix" onClick={clear}>
                  <CloseIcon />
                </IconButton>
                <div className={styles.pickedActions}>
                  <Button onClick={mark}>{allMarked ? "Ne plus surligner" : "Surligner"}</Button>
                  <Button variant="primary" icon={<ShareIcon />} aria-haspopup="dialog" onClick={() => setSharing(true)}>
                    Partager<span className="sr-only"> {passage}</span>
                  </Button>
                </div>
              </div>
            ) : (
              transport
            )}
          </div>
          <p className="sr-only" role="status">
            {message}
          </p>
        </div>
        <PassagePicker open={choosing} current={current} onClose={() => setChoosing(false)} />
        <ReadingSettings open={adjusting} onClose={() => setAdjusting(false)} />
        <ShareCard
          content={sharing && range && verses ? { label: passage, text: passageText(verses, range), cover } : null}
          onClose={() => setSharing(false)}
        />
      </Dialog>
    </section>
  );
}
