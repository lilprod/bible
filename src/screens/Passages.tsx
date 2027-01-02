import { useState, type CSSProperties } from "react";
import { usePlayer, useToday } from "../app/hooks";
import { SEARCH } from "../app/routes";
import { commandFor } from "../app/selectors";
import { navigation, playChapter } from "../app/services";
import type { CardContent } from "../app/verseCard";
import { catalog, chapterCover, passagesOf, themeById, verseOfDay, type Passage, type Theme } from "../data";
import { Backdrop, Button, ChevronLeftIcon, CoverArt, IconButton, PageTitle, PauseIcon, PlayIcon, Section, ShareIcon } from "../ui";
import { showPassage } from "./Highlights";
import styles from "./Passages.module.css";
import screens from "./screens.module.css";
import { ShareCard } from "./ShareCard";

/** « Jean 3:16 ». */
const labelOf = ({ ref, numbers }: Passage): string => `${catalog.label(ref)}:${numbers}`;
const cardOf = (passage: Passage): CardContent => ({ label: labelOf(passage), text: passage.text, cover: chapterCover(passage.ref) });

function PlayPassage({ passage: { ref }, primary }: { passage: Passage; primary?: boolean }) {
  const active = usePlayer((s) => commandFor(s, ref) === "pause");
  const label = catalog.label(ref);
  return (
    <Button variant={primary ? "primary" : "secondary"} icon={active ? <PauseIcon size={20} /> : <PlayIcon size={20} />} onClick={() => playChapter(ref)}>
      {active ? "Pause" : `Écouter ${label}`}
    </Button>
  );
}

/** Le verset du jour, en entier sur une peinture. */
export function VerseOfDay() {
  const passage = verseOfDay(new Date(useToday()));
  const [card, setCard] = useState<CardContent | null>(null);
  const cover = chapterCover(passage.ref);
  return (
    <Section title="Le verset du jour">
      <div className={styles.daily} data-theme="dark" style={{ "--tint": cover.tint } as CSSProperties}>
        <CoverArt cover={cover} size="l" className={styles.art} />
        <div className={styles.body}>
          <button type="button" className={styles.verse} onClick={() => showPassage(passage)}>
            <span className={styles.text}>{passage.text}</span>
            <span className={styles.place}>{labelOf(passage)}</span>
          </button>
          <div className={styles.actions}>
            <PlayPassage passage={passage} primary />
            <Button icon={<ShareIcon size={20} />} onClick={() => setCard(cardOf(passage))}>
              Partager
            </Button>
          </div>
        </div>
      </div>
      <ShareCard content={card} onClose={() => setCard(null)} />
    </Section>
  );
}

/** Accès aux thèmes. */
export function ThemeList({ themes }: { themes: readonly Theme[] }) {
  return (
    <ul className={styles.themes}>
      {themes.map(({ id, name }) => (
        <li key={id}>
          <Button onClick={() => navigation.go({ screen: "theme", theme: id })}>{name}</Button>
        </li>
      ))}
    </ul>
  );
}

export function ThemeScreen({ id }: { id: string }) {
  const [card, setCard] = useState<CardContent | null>(null);
  const theme = themeById(id);
  if (!theme) return null;
  const [book, chapter] = theme.cover;
  return (
    <>
      <Backdrop color={chapterCover({ book, chapter }).tint} />
      <Button variant="quiet" className={screens.back} icon={<ChevronLeftIcon size={20} />} onClick={() => navigation.backTo(SEARCH)}>
        Recherche
      </Button>
      <PageTitle>{theme.name}</PageTitle>
      <ul className={styles.list}>
        {passagesOf(theme).map((passage) => (
          <li key={passage.key}>
            <button type="button" className={styles.verse} onClick={() => showPassage(passage)}>
              <span className={styles.text}>{passage.text}</span>
              <span className={styles.place}>{labelOf(passage)}</span>
            </button>
            <div className={styles.actions}>
              <PlayPassage passage={passage} />
              <IconButton label={`Partager ${labelOf(passage)}`} onClick={() => setCard(cardOf(passage))}>
                <ShareIcon />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
      <ShareCard content={card} onClose={() => setCard(null)} />
    </>
  );
}
