import { useState, useSyncExternalStore } from "react";
import { useDownloads, useFavorites, useOnline, usePlayer, useStatuses, useToday } from "../app/hooks";
import { favoriteBooks } from "../app/kept";
import { progress } from "../app/progress";
import { LIBRARY } from "../app/routes";
import { commandFor, homeBooks } from "../app/selectors";
import { dismissResume, hasStarted, navigation, playChapter, playerActions, resumeClosed } from "../app/services";
import { bookCover, CALM, catalog, chapterCover, chapterOfDay, GREAT_STORIES, LIFE_OF_JESUS, SECTIONS, storyAt } from "../data";
import type { BookId, ChapterRef, Testament } from "../types";
import {
  Backdrop,
  Button,
  CardGrid,
  Carousel,
  ChapterList,
  Columns,
  downloadOf,
  EmptyState,
  Feature,
  formatDuration,
  PageTitle,
  PauseIcon,
  Pills,
  PlayIcon,
  ResumeHero,
  Section,
  summarizeBook,
  Tiles,
  WelcomeHero,
} from "../ui";
import { AppearancePanel } from "./AppearancePanel";
import { BookmarkSection } from "./Bookmarks";
import { bookCard, chapterCard, openBook, secondsOfBook, storyCard } from "./cards";
import { kept, type HomeFilter } from "./filters";
import { InstallOffer } from "./InstallOffer";
import { PlanSection } from "./PlanSection";
import styles from "./screens.module.css";

const UPCOMING = 3;
const FIRST: ChapterRef = { book: 1, chapter: 1 };
/** Livres qu'on écoute en une fois. */
const SHORT_SECONDS = 25 * 60;
const SHORT_BOOKS = catalog.books.filter((book) => secondsOfBook(book) <= SHORT_SECONDS);

const FILTERS = [
  { value: "tout", label: "Tout" },
  { value: "ancien", label: "Ancien Testament" },
  { value: "nouveau", label: "Nouveau Testament" },
  { value: "appareil", label: "Sur l’appareil" },
] as const satisfies readonly { value: HomeFilter; label: string }[];

/** La lecture est lancée d'abord : `player.open` doit rester dans le geste. */
function startListening() {
  playChapter(FIRST);
  navigation.openPlayer();
}

function Hero() {
  const snapshot = usePlayer((s) => s);
  const book = catalog.book(snapshot.current.book);
  return book ? <ResumeHero book={book} snapshot={snapshot} onPlay={playerActions.onPlay} onPause={playerActions.onPause} onClose={closeHero} /> : null;
}

/** La croix disparaît avec l'encart : le focus revient au contenu. */
function closeHero() {
  dismissResume();
  document.getElementById("contenu")?.focus({ preventScroll: true });
}

/** `first`, livre dont l'encart est fermé : on y revient d'ici. Puis livres récents, favoris, puis de quoi commencer : toujours six. */
function QuickAccess({ first }: { first: BookId | null }) {
  const heard = useSyncExternalStore(progress.subscribe, progress.get);
  const favorites = useSyncExternalStore(favoriteBooks.subscribe, favoriteBooks.get);
  const books = homeBooks(heard, favorites, first).flatMap((id) => catalog.book(id) ?? []);
  return (
    <Tiles
      items={books.map((book) => ({ key: String(book.id), cover: bookCover(book.id), title: book.name, onSelect: () => openBook(book) }))}
    />
  );
}

function Daily() {
  const ref = chapterOfDay(new Date(useToday()));
  const active = usePlayer((s) => commandFor(s, ref) === "pause");
  const label = catalog.label(ref);
  const story = storyAt(ref)?.title;
  return (
    <Section title="Le chapitre du jour">
      <Feature cover={chapterCover(ref)} title={story ?? label} detail={`${story === undefined ? "" : `${label}, `}${formatDuration(catalog.durationOf(ref))}`}>
        <Button variant="primary" icon={active ? <PauseIcon /> : <PlayIcon />} onClick={() => playChapter(ref)}>
          {active ? "Pause" : `Écouter ${label}`}
        </Button>
      </Feature>
    </Section>
  );
}

function Lists() {
  const current = usePlayer((s) => s.current);
  const downloads = useStatuses();
  const favorites = useFavorites();
  const item = (ref: ChapterRef) => ({
    ref,
    label: catalog.label(ref),
    bytes: catalog.sizeOf(ref),
    available: downloadOf(downloads, ref)?.status === "ready",
  });
  const upcoming: ChapterRef[] = [];
  for (let next = catalog.next(current); next && upcoming.length < UPCOMING; next = catalog.next(next)) upcoming.push(next);
  const favored = [...favorites].flatMap((key) => catalog.parseKey(key) ?? []);
  return (
    <Columns>
      {favored.length > 0 && (
        <Section title="Favoris">
          <ChapterList items={favored.map(item)} onPlay={playChapter} />
        </Section>
      )}
      <BookmarkSection />
      {upcoming.length > 0 && (
        <Section title="Ensuite">
          <ChapterList items={upcoming.map(item)} onPlay={playChapter} />
        </Section>
      )}
    </Columns>
  );
}

function Everything({ started }: { started: boolean }) {
  return (
    <>
      <PlanSection />
      <Daily />
      <Section title="Grands récits">
        <Carousel items={GREAT_STORIES.map(({ ref }) => storyCard(ref))} />
      </Section>
      <Section title="La vie de Jésus">
        <Carousel items={LIFE_OF_JESUS.map(({ ref }) => storyCard(ref))} />
      </Section>
      {started && <Lists />}
      <Section title="Pour s’apaiser">
        <Carousel items={CALM.map((ref) => chapterCard(ref))} />
      </Section>
      <Section title="À écouter d’une traite">
        <Carousel items={SHORT_BOOKS.map((book) => bookCard(book, formatDuration(secondsOfBook(book))))} />
      </Section>
      <AppearancePanel />
      <InstallOffer />
    </>
  );
}

function ByTestament({ testament }: { testament: Testament }) {
  return SECTIONS.map(({ id, name }) => {
    const books = catalog.books.filter((book) => book.section === name && book.testament === testament);
    return books.length === 0 ? null : (
      <Section key={id} title={name}>
        <Carousel items={books.map((book) => bookCard(book))} />
      </Section>
    );
  });
}

function OnDevice() {
  const downloads = useStatuses();
  const books = catalog.books.filter((book) => summarizeBook(book, downloads).readyChapters > 0);
  if (books.length > 0) {
    return (
      <Section title="Livres sur cet appareil">
        <CardGrid items={books.map((book) => bookCard(book))} />
      </Section>
    );
  }
  return (
    <EmptyState
      title="Aucun livre sur cet appareil"
      text="Téléchargez un livre en Wi-Fi pour l’écouter ensuite sans connexion."
      action={
        <Button variant="primary" wide onClick={() => navigation.go(LIBRARY)}>
          Choisir un livre
        </Button>
      }
    />
  );
}

export function ListenScreen() {
  const started = usePlayer(hasStarted);
  const online = useOnline();
  const firstReady = useDownloads((chapters) => downloadOf(chapters, FIRST)?.status === "ready");
  const current = usePlayer((s) => s.current);
  const closed = useSyncExternalStore(resumeClosed.subscribe, resumeClosed.get);
  const [filter, setFilter] = useState(kept.home);
  const title = FILTERS.find((item) => item.value === filter)?.label;
  const pills = (
    <Pills
      label="Filtrer l’accueil"
      options={FILTERS}
      value={filter}
      onChange={(value) => {
        kept.home = value;
        setFilter(value);
      }}
    />
  );
  if (filter !== "tout") {
    return (
      <>
        {pills}
        <h1 className="sr-only">{title}</h1>
        {filter === "appareil" ? <OnDevice /> : <ByTestament testament={filter} />}
      </>
    );
  }
  const welcome = (
    <WelcomeHero totalChapters={catalog.totalChapters} canStart={online || firstReady} onStart={startListening} onBrowse={() => navigation.go(LIBRARY)} />
  );
  return (
    <>
      {started && !closed && <Backdrop color={chapterCover(current).tint} />}
      <div className={styles.home}>
        {!started && welcome}
        {pills}
        {started && (closed ? <PageTitle>À vous de choisir</PageTitle> : <Hero />)}
        <QuickAccess first={started && closed ? current.book : null} />
      </div>
      <Everything started={started} />
    </>
  );
}
