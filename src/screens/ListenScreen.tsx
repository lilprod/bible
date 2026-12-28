import { useDownloads, useFavorites, useOnline, usePlayer, useStatuses } from "../app/hooks";
import { LIBRARY } from "../app/routes";
import { hasStarted, navigation, playChapter, playerActions } from "../app/services";
import { catalog } from "../data";
import type { ChapterRef } from "../types";
import { ChapterList, Columns, downloadOf, ResumeHero, Section, WelcomeHero } from "../ui";
import { AppearancePanel } from "./AppearancePanel";
import { BookmarkSection } from "./Bookmarks";
import { InstallOffer } from "./InstallOffer";
import { PlanSection } from "./PlanSection";

const UPCOMING = 3;
const FIRST: ChapterRef = { book: 1, chapter: 1 };

/** La lecture est lancée d'abord : `player.open` doit rester dans le geste. */
function startListening() {
  playChapter(FIRST);
  navigation.openPlayer();
}

function Hero() {
  const snapshot = usePlayer((s) => s);
  const book = catalog.book(snapshot.current.book);
  return book ? <ResumeHero book={book} snapshot={snapshot} onPlay={playerActions.onPlay} onPause={playerActions.onPause} /> : null;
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
  const kept = [...favorites].flatMap((key) => catalog.parseKey(key) ?? []);
  return (
    <Columns>
      {kept.length > 0 && (
        <Section title="Favoris">
          <ChapterList items={kept.map(item)} onPlay={playChapter} />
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

export function ListenScreen() {
  const started = usePlayer(hasStarted);
  const online = useOnline();
  const firstReady = useDownloads((chapters) => downloadOf(chapters, FIRST)?.status === "ready");
  return (
    <>
      {started ? (
        <>
          <Hero />
          <PlanSection />
          <Lists />
        </>
      ) : (
        <WelcomeHero
          books={catalog.books}
          totalChapters={catalog.totalChapters}
          canStart={online || firstReady}
          onStart={startListening}
          onBrowse={() => navigation.go(LIBRARY)}
        />
      )}
      {!started && <PlanSection />}
      <AppearancePanel />
      <InstallOffer />
    </>
  );
}
