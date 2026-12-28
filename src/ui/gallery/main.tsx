import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../styles/index.css";
import { catalog } from "../../data";
import type { Book, ChapterDownload, ChapterKey, ChapterRef, PauseReason, PlayerSnapshot } from "../../types";
import {
  AppShell,
  BibleRelief,
  BookHeader,
  BookList,
  Button,
  ChapterGrid,
  ChapterLegend,
  ChapterList,
  chapterStatus,
  Columns,
  ConfirmDialog,
  DownloadButton,
  downloadOf,
  DownloadList,
  DownloadRow,
  EmptyState,
  ErrorMessage,
  formatBytes,
  FullPlayer,
  MiniPlayer,
  OfflineBanner,
  PageTitle,
  plural,
  ResumeHero,
  Section,
  Shelf,
  StorageGauge,
  summarizeBook,
  WelcomeHero,
  type PlayerActions,
  type SleepLeft,
  type Tab,
} from "..";
import { bookOf, FAVORITES, FULL, IN_PROGRESS, JEAN, PSAUMES, snapshotFor, SOME_READY } from "./fixtures";

type Downloads = ReadonlyMap<ChapterKey, ChapterDownload>;
const EMPTY: Downloads = new Map();
const noop = () => undefined;

const SCREENS: Readonly<Record<string, readonly string[]>> = {
  ecouter: ["premiere-visite", "reprise", "hors-ligne"],
  bibliotheque: ["liste", "livre", "livre-en-cours", "livre-long", "hors-ligne", "livre-hors-ligne"],
  telechargements: ["vide", "en-cours", "plein", "suppression", "hors-ligne"],
  lecteur: ["lecture", "chargement", "vitesse", "minuterie", "erreur", "titre-long"],
};

const params = new URLSearchParams(location.search);
const screen = params.get("ecran");
const state = params.get("etat") ?? SCREENS[screen ?? ""]?.[0] ?? "";
const theme = params.get("theme");
if (theme === "clair" || theme === "sombre") {
  document.documentElement.dataset.theme = theme === "clair" ? "light" : "dark";
}

function go(nextScreen: string, nextState?: string) {
  const next = new URLSearchParams({ ecran: nextScreen });
  if (nextState) next.set("etat", nextState);
  if (theme) next.set("theme", theme);
  location.search = next.toString();
}

const TAB_SCREEN: Readonly<Record<Tab, string>> = { listen: "ecouter", library: "bibliotheque", downloads: "telechargements" };
const online = !state.includes("hors-ligne");

/** Lecteur factice : les commandes répondent, sans son. */
function useFakePlayer(start: PlayerSnapshot) {
  const [snapshot, setSnapshot] = useState(start);
  const change = (next: Partial<PlayerSnapshot>) => setSnapshot((old) => ({ ...old, ...next }));
  const open = (ref: ChapterRef | undefined) => {
    if (ref) setSnapshot((old) => snapshotFor(ref, { status: "playing", rate: old.rate, autoAdvance: old.autoAdvance }));
  };
  const actions: PlayerActions = {
    onPlay: () => change({ status: "playing", error: null }),
    onPause: () => change({ status: "paused" }),
    onRetry: () => change({ status: "loading", error: null }),
    onNext: () => open(catalog.next(snapshot.current)),
    onPrevious: () => open(catalog.previous(snapshot.current)),
    onSkip: (seconds) =>
      setSnapshot((old) => ({
        ...old,
        positionSeconds: Math.min(old.durationSeconds ?? 0, Math.max(0, old.positionSeconds + seconds)),
      })),
    onSeek: (positionSeconds) => change({ positionSeconds }),
  };
  return { snapshot, change, open, actions };
}

function startSnapshot(): PlayerSnapshot {
  const jean3 = { book: JEAN, chapter: 3 };
  switch (state) {
    case "premiere-visite":
      return snapshotFor({ book: 1, chapter: 1 });
    case "erreur":
      return snapshotFor({ book: PSAUMES, chapter: 23 }, { status: "error", error: "unavailable" });
    case "chargement":
      return snapshotFor({ book: JEAN, chapter: 4 }, { status: "loading" });
    case "titre-long":
      return snapshotFor({ book: 52, chapter: 4 }, { status: "playing", positionSeconds: 41 });
    default:
      return snapshotFor(jean3, { status: screen === "lecteur" ? "playing" : "paused", positionSeconds: 127 });
  }
}

type Fake = ReturnType<typeof useFakePlayer>;

function Listen({ player }: { player: Fake }) {
  const { snapshot, actions, open } = player;
  if (state === "premiere-visite") {
    return (
      <WelcomeHero
        books={catalog.books}
        totalChapters={catalog.totalChapters}
        canStart
        onStart={() => go("lecteur", "lecture")}
        onBrowse={() => go("bibliotheque")}
      />
    );
  }
  const item = (ref: ChapterRef) => ({
    ref,
    label: catalog.label(ref),
    bytes: catalog.sizeOf(ref),
    available: downloadOf(SOME_READY, ref)?.status === "ready",
  });
  const upcoming: ChapterRef[] = [];
  let next = catalog.next(snapshot.current);
  while (next && upcoming.length < 3) {
    upcoming.push(next);
    next = catalog.next(next);
  }
  return (
    <>
      <ResumeHero book={bookOf(snapshot.current.book)} snapshot={snapshot} onPlay={actions.onPlay} onPause={actions.onPause} />
      <Columns>
        <Section title="Ensuite">
          <ChapterList items={upcoming.map(item)} onPlay={open} />
        </Section>
        <Section title="Favoris">
          <ChapterList items={FAVORITES.map(item)} onPlay={open} />
        </Section>
      </Columns>
    </>
  );
}

function Library({ player }: { player: Fake }) {
  const [selected, setSelected] = useState(JEAN);
  const items = catalog.books.map((book) => ({ book, offline: summarizeBook(book, SOME_READY) }));
  const openBook = () => go("bibliotheque", online ? "livre" : "livre-hors-ligne");
  const current = player.snapshot.current.book;
  return (
    <>
      <PageTitle>Bibliothèque</PageTitle>
      <Shelf
        books={catalog.books}
        selected={selected}
        onSelect={setSelected}
        onOpen={openBook}
        isReady={(book) => summarizeBook(book, SOME_READY).status === "ready"}
      />
      <Section
        title="Ancien Testament"
        aside={
          <Button variant="quiet" onClick={() => document.getElementById("nouveau")?.scrollIntoView({ behavior: "smooth" })}>
            Aller au Nouveau
          </Button>
        }
      >
        <BookList items={items.filter((i) => i.book.testament === "ancien")} current={current} online={online} onOpen={openBook} />
      </Section>
      <div id="nouveau">
        <Section title="Nouveau Testament">
          <BookList items={items.filter((i) => i.book.testament === "nouveau")} current={current} online={online} onOpen={openBook} />
        </Section>
      </div>
    </>
  );
}

function BookPage({ player }: { player: Fake }) {
  const book = bookOf(state === "livre-long" ? PSAUMES : state === "livre-hors-ligne" ? 1 : JEAN);
  const downloads = state === "livre-en-cours" ? IN_PROGRESS : state === "livre-hors-ligne" ? SOME_READY : EMPTY;
  const { current } = player.snapshot;
  const chapter = current.book === book.id ? current.chapter : null;
  const status = (n: number) => downloadOf(downloads, { book: book.id, chapter: n });
  const shown = (["ready", "downloading", "queued", "failed"] as const).filter((s) =>
    book.sizes.some((_, index) => chapterStatus(status(index + 1)) === s),
  );
  return (
    <>
      <BookHeader
        book={book}
        favorite={false}
        onToggleFavorite={() => {}}
        startAt={chapter ?? 1}
        resume={chapter !== null}
        playing={chapter !== null && player.snapshot.status === "playing"}
        onPause={player.actions.onPause}
        current={chapter}
        isReady={(n) => status(n)?.status === "ready"}
        canListen={online || status(chapter ?? 1)?.status === "ready"}
        onBack={() => go("bibliotheque")}
        onListen={player.actions.onPlay}
        download={
          <DownloadButton
            book={book}
            offline={summarizeBook(book, downloads)}
            paused={null}
            online={online}
            onDownload={() => go("bibliotheque", "livre-en-cours")}
            onCancel={() => go("bibliotheque", "livre")}
            onRetry={noop}
            onRemove={() => go("telechargements", "suppression")}
          />
        }
      />
      <Section title="Chapitres">
        <ChapterGrid
          book={book}
          current={chapter}
          downloadOf={status}
          online={online}
          onPlay={(n) => player.open({ book: book.id, chapter: n })}
        />
        {shown.length > 0 && <ChapterLegend statuses={shown} />}
      </Section>
    </>
  );
}

function Downloads() {
  const [confirming, setConfirming] = useState<Book | null>(state === "suppression" ? bookOf(JEAN) : null);
  const [paused, setPaused] = useState<PauseReason | null>(state === "plein" ? "storage-full" : null);
  const downloads = state === "vide" ? EMPTY : state === "plein" ? FULL : state === "en-cours" ? IN_PROGRESS : SOME_READY;
  const all = catalog.books.map((book) => ({ book, offline: summarizeBook(book, downloads) }));
  const listed = all.filter(({ offline }) => offline.status !== "online");
  const active = listed
    .filter(({ offline }) => ["downloading", "queued", "failed"].includes(offline.status))
    .sort((a, b) => Number(b.offline.status === "downloading") - Number(a.offline.status === "downloading"));
  const kept = listed.filter((entry) => !active.includes(entry));
  const used = listed.reduce((sum, { offline }) => sum + offline.receivedBytes, 0);

  if (listed.length === 0) {
    return (
      <>
        <PageTitle>Téléchargements</PageTitle>
        <BibleRelief books={catalog.books} isReady={() => false} size="m" />
        <div style={{ marginTop: "var(--s6)" }}>
          <EmptyState
            title="Écoutez sans connexion"
            text="Téléchargez un livre en Wi-Fi. Il restera sur cet appareil, même en mode avion."
            action={
              <Button variant="primary" wide onClick={() => go("bibliotheque")}>
                Choisir un livre
              </Button>
            }
          />
        </div>
        <Section title="Toute la Bible">
          <p style={{ color: "var(--ink-2)", marginBottom: "var(--s4)" }}>
            {plural(66, "livre")}, {formatBytes(catalog.totalBytes)}. Prévoyez du temps et de la place.
          </p>
          <Button wide>Télécharger, {formatBytes(catalog.totalBytes)}</Button>
        </Section>
      </>
    );
  }

  const row = ({ book, offline }: (typeof listed)[number]) => (
    <DownloadRow
      key={book.id}
      book={book}
      offline={offline}
      paused={online ? paused : "offline"}
      onOpen={() => go("bibliotheque", "livre")}
      onCancel={noop}
      onRetry={noop}
      onRemove={() => setConfirming(book)}
    />
  );
  return (
    <>
      <PageTitle>Téléchargements</PageTitle>
      {state === "plein" && (
        <div style={{ marginBottom: "var(--s6)" }}>
          <ErrorMessage
            title="Il n’y a plus de place sur cet appareil"
            text="Supprimez un livre déjà écouté. Le téléchargement reprendra ensuite."
          />
        </div>
      )}
      <BibleRelief books={catalog.books} isReady={(book) => all[book.id - 1]?.offline.status === "ready"} size="m" />
      <p style={{ color: "var(--ink-2)", margin: "var(--s3) 0 var(--s6)" }}>
        {plural(all.filter(({ offline }) => offline.status === "ready").length, "livre")} sur 66, en traits pleins.
      </p>
      <StorageGauge audioBytes={used} availableBytes={state === "plein" ? 2_400_000 : 1_840_000_000} />
      <Columns>
        {active.length > 0 && (
          <Section
            title={paused ? "En pause" : "En cours"}
            aside={
              paused === "storage-full" ? undefined : (
                <Button variant="primary" style={{ minHeight: "3rem", fontSize: "var(--text-m)", margin: 0 }} onClick={() => setPaused(paused ? null : "user")}>
                  {paused ? "Reprendre" : "Mettre en pause"}
                </Button>
              )
            }
          >
            {paused === null && <p style={{ color: "var(--ink-2)", marginBottom: "var(--s3)" }}>Gardez l’application ouverte.</p>}
            <DownloadList>{active.map(row)}</DownloadList>
          </Section>
        )}
        <Section title="Sur cet appareil">
          <DownloadList>{kept.map(row)}</DownloadList>
        </Section>
      </Columns>
      <ConfirmDialog
        open={confirming !== null}
        title={`Supprimer ${confirming?.name ?? "ce livre"} de cet appareil ?`}
        text={`Vous récupérez ${formatBytes(confirming?.sizes.reduce((a, b) => a + b, 0) ?? 0)}. Vos favoris et votre position sont gardés.`}
        confirmLabel="Supprimer"
        onConfirm={() => setConfirming(null)}
        onCancel={() => setConfirming(null)}
      />
    </>
  );
}

function App() {
  const player = useFakePlayer(startSnapshot());
  const [full, setFull] = useState(screen === "lecteur");
  const [favorite, setFavorite] = useState(state !== "erreur");
  const [sleep, setSleep] = useState<SleepLeft>(state === "minuterie" ? 24 : null);
  const { snapshot, actions, change } = player;
  useEffect(() => {
    const index = ["vitesse", "minuterie"].indexOf(state);
    document.querySelectorAll<HTMLButtonElement>('[aria-haspopup="dialog"]')[index]?.click();
  }, []);
  const book = bookOf(snapshot.current.book);
  const nav = {
    hasPrevious: catalog.previous(snapshot.current) !== undefined,
    hasNext: catalog.next(snapshot.current) !== undefined,
  };
  const tab: Tab = screen === "bibliotheque" ? "library" : screen === "telechargements" ? "downloads" : "listen";
  return (
    <>
      <AppShell
        current={tab}
        downloading={state.includes("en-cours")}
        onNavigate={(next) => go(TAB_SCREEN[next], next === "listen" ? "reprise" : undefined)}
        banner={online ? undefined : <OfflineBanner readyChapters={SOME_READY.size} />}
        player={
          state === "premiere-visite" ? undefined : (
            <MiniPlayer book={book} snapshot={snapshot} {...nav} actions={actions} onExpand={() => setFull(true)} onClose={noop} />
          )
        }
      >
        {tab === "listen" ? <Listen player={player} /> : tab === "downloads" ? <Downloads /> : /^livre/.test(state) ? <BookPage player={player} /> : <Library player={player} />}
      </AppShell>
      <FullPlayer
        onStop={() => setFull(false)}
        open={full}
        onClose={() => setFull(false)}
        book={book}
        snapshot={snapshot}
        offline={chapterStatus(downloadOf(SOME_READY, snapshot.current))}
        favorite={favorite}
        sleepLeft={sleep}
        {...nav}
        actions={actions}
        onToggleFavorite={() => setFavorite(!favorite)}
        onBookmark={() => {}}
        onRate={(rate) => change({ rate })}
        onAutoAdvance={(autoAdvance) => change({ autoAdvance })}
        onSleepTimer={setSleep}
      />
    </>
  );
}

function Index() {
  return (
    <main style={{ padding: "var(--s6) var(--gutter)", maxWidth: "48rem" }}>
      <PageTitle>Maquettes</PageTitle>
      {Object.entries(SCREENS).map(([name, states]) => (
        <Section key={name} title={name}>
          <ul>
            {states.map((s) => (
              <li key={s} style={{ minHeight: "2.75rem" }}>
                {s} : <a href={`?ecran=${name}&etat=${s}&theme=clair`}>clair</a>, <a href={`?ecran=${name}&etat=${s}&theme=sombre`}>sombre</a>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Élément #root introuvable");
createRoot(root).render(<StrictMode>{screen !== null && screen in SCREENS ? <App /> : <Index />}</StrictMode>);
