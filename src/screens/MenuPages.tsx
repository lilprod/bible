import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useFavorites, usePlayer, useStatuses, useToday } from "../app/hooks";
import { clearHistory, groupRecents, listeningDays, listeningStats, recents, type ListeningStats, type Recent } from "../app/history";
import { bookmarks, favoriteBooks } from "../app/kept";
import { highlights } from "../app/highlights";
import { finishedBooks, markNewsSeen, RELEASES } from "../app/news";
import { listenedIn } from "../app/progress";
import { DOWNLOADS, LIBRARY, LISTEN, PAGES, type PageId } from "../app/routes";
import { commandFor } from "../app/selectors";
import { navigation, playChapter, player } from "../app/services";
import { catalog } from "../data";
import type { ChapterRef, Testament } from "../types";
import {
  Button,
  ChapterList,
  ChevronLeftIcon,
  ConfirmDialog,
  downloadOf,
  EmptyState,
  formatCount,
  formatDuration,
  formatRate,
  formatTime,
  PageTitle,
  ProgressBar,
  RatePicker,
  Section,
} from "../ui";
import { AppearancePanel } from "./AppearancePanel";
import { BookmarkSection } from "./Bookmarks";
import { Daily } from "./Daily";
import { VerseOfDay } from "./Passages";
import { HighlightSection } from "./Highlights";
import { InstallOffer } from "./InstallOffer";
import styles from "./MenuPages.module.css";
import { useProgress } from "./Progression";
import shared from "./screens.module.css";
import { Books } from "./SearchScreen";

const longDate = (date: Date) => date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

const chooseBook = (
  <Button variant="primary" wide onClick={() => navigation.go(LIBRARY)}>
    Choisir un livre
  </Button>
);

/* ---------- Récents ---------- */

function Recents() {
  const all = useSyncExternalStore(recents.subscribe, recents.get);
  const now = new Date(useToday());
  if (all.length === 0) {
    return <EmptyState title="Rien pour l’instant" text="Les chapitres que vous écoutez apparaîtront ici, avec l’endroit où reprendre." action={chooseBook} />;
  }
  /** Le chapitre en cours bascule lecture et pause ; les autres repartent de l'endroit gardé. */
  const play = (ref: ChapterRef) => {
    const seconds = all.find((item) => catalog.toKey(item.ref) === catalog.toKey(ref))?.seconds ?? 0;
    if (commandFor(player.getSnapshot(), ref) === "open") player.open(ref, seconds);
    else playChapter(ref);
  };
  const row = ({ ref, seconds }: Recent) => ({
    ref,
    label: catalog.label(ref),
    bytes: catalog.sizeOf(ref),
    available: false,
    detail: seconds > 0 ? `Reprendre à ${formatTime(seconds)}` : formatDuration(catalog.durationOf(ref)),
  });
  return groupRecents(all, now).map(({ title, items }) => (
    <Section key={title} title={title}>
      <ChapterList items={items.map(row)} onPlay={play} />
    </Section>
  ));
}

/* ---------- Statistiques ---------- */

/** Une barre par jour, sa durée écrite au-dessus : rien à survoler. Aujourd'hui porte la couleur du repère. */
function Week({ week }: { week: ListeningStats["week"] }) {
  const most = Math.max(60, ...week.map((day) => day.seconds));
  return (
    <ul className={styles.week}>
      {week.map(({ date, seconds }, index) => {
        const today = index === week.length - 1;
        return (
          <li key={date.toDateString()} className={today ? styles.today : undefined}>
            <span className="sr-only">
              {today ? "Aujourd’hui" : date.toLocaleDateString("fr-FR", { weekday: "long" })} : {seconds > 0 ? formatDuration(seconds) : "pas d’écoute"}
            </span>
            <span className={styles.value} aria-hidden="true">
              {seconds > 0 ? formatDuration(seconds) : ""}
            </span>
            <span className={styles.track} aria-hidden="true">
              <span style={{ height: `${(seconds / most) * 100}%` }} />
            </span>
            <span className={styles.day} aria-hidden="true">
              {date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const TESTAMENTS: readonly { id: Testament; name: string }[] = [
  { id: "ancien", name: "Ancien Testament" },
  { id: "nouveau", name: "Nouveau Testament" },
];

function Stats() {
  const days = useSyncExternalStore(listeningDays.subscribe, listeningDays.get);
  const heard = useProgress();
  const stats = listeningStats(days, new Date(useToday()));
  const parts = TESTAMENTS.map(({ id, name }) => {
    const books = catalog.books.filter((book) => book.testament === id);
    return {
      name,
      done: books.reduce((sum, book) => sum + listenedIn(book.id, heard), 0),
      total: books.reduce((sum, book) => sum + book.sizes.length, 0),
      finished: books.filter((book) => listenedIn(book.id, heard) === book.sizes.length).length,
    };
  });
  const figures = [
    { name: "Temps total", value: stats.totalSeconds > 0 ? formatDuration(stats.totalSeconds) : `0\u00a0min` },
    { name: "Jours d’écoute", value: formatCount(stats.activeDays) },
    { name: "Chapitres écoutés", value: formatCount(parts.reduce((sum, part) => sum + part.done, 0)) },
    { name: "Livres terminés", value: formatCount(parts.reduce((sum, part) => sum + part.finished, 0)) },
  ];
  return (
    <>
      <section className={styles.lead} aria-labelledby="semaine">
        <h2 id="semaine">Ces 7 derniers jours</h2>
        <p className={styles.big}>{stats.weekSeconds > 0 ? formatDuration(stats.weekSeconds) : `0\u00a0min`}</p>
        <Week week={stats.week} />
        <p className={styles.note}>
          {stats.since ? `Temps compté sur cet appareil depuis le ${longDate(stats.since)}.` : "Le temps se compte à partir de votre prochaine écoute."}
        </p>
      </section>
      <dl className={styles.figures}>
        {figures.map(({ name, value }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Section title="Votre avancée">
        <div className={shared.stack}>
          {parts.map(({ name, done, total }) => (
            <div key={name} className={styles.part}>
              <p>
                {name}
                <span>
                  {formatCount(done)} sur {formatCount(total)} chapitres
                </span>
              </p>
              <ProgressBar value={done / total} label={`${name} écouté`} />
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

/* ---------- Fil d'actualités ---------- */

function News() {
  const heard = useProgress();
  useEffect(markNewsSeen, []);
  const items = [...finishedBooks(heard), ...RELEASES].sort((a, b) => b.date.getTime() - a.date.getTime());
  return (
    <>
      <VerseOfDay />
      <Daily />
      <Section title="Dernières nouvelles">
        <ul className={styles.feed}>
          {items.map(({ id, date, title, text }) => (
            <li key={id}>
              <h3>{title}</h3>
              {text !== "" && <p>{text}</p>}
              <p className={styles.date}>{longDate(date)}</p>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

/* ---------- Favoris ---------- */

function Favorites() {
  const chapters = useFavorites();
  const downloads = useStatuses();
  const ids = useSyncExternalStore(favoriteBooks.subscribe, favoriteBooks.get);
  const marks = useSyncExternalStore(bookmarks.subscribe, bookmarks.get);
  const verses = useSyncExternalStore(highlights.subscribe, highlights.get);
  const books = catalog.books.filter((book) => ids.includes(book.id));
  const refs = [...chapters].flatMap((key) => catalog.parseKey(key) ?? []);
  if (books.length === 0 && refs.length === 0 && marks.length === 0 && verses.length === 0) {
    return (
      <EmptyState
        title="Aucun favori"
        text="Touchez Favori sur la page d’un livre, l’étoile ou le marque-page dans le lecteur, ou surlignez un verset, pour les retrouver ici."
        action={chooseBook}
      />
    );
  }
  return (
    <>
      <BookmarkSection />
      <HighlightSection />
      {refs.length > 0 && (
        <Section title="Chapitres favoris">
          <ChapterList
            items={refs.map((ref) => ({ ref, label: catalog.label(ref), bytes: catalog.sizeOf(ref), available: downloadOf(downloads, ref)?.status === "ready" }))}
            onPlay={playChapter}
          />
        </Section>
      )}
      {books.length > 0 && (
        <Section title="Livres favoris">
          <Books books={books} flat />
        </Section>
      )}
    </>
  );
}

/* ---------- Préférences ---------- */

function Listening() {
  const rate = usePlayer((s) => s.rate);
  const auto = usePlayer((s) => s.autoAdvance);
  const [open, setOpen] = useState(false);
  return (
    <Section title="Lecture">
      <button type="button" className={styles.setting} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span>Vitesse</span>
        <span className={styles.state}>{formatRate(rate)}</span>
      </button>
      <button type="button" role="switch" aria-checked={auto} className={styles.setting} onClick={() => player.setAutoAdvance(!auto)}>
        <span>Enchaîner les chapitres</span>
        <span className={styles.state} aria-hidden="true">
          {auto ? "Oui" : "Non"}
        </span>
      </button>
      <RatePicker open={open} rate={rate} onChoose={player.setRate} onClose={() => setOpen(false)} />
    </Section>
  );
}

function Privacy() {
  const count = useSyncExternalStore(recents.subscribe, recents.get).length;
  const days = useSyncExternalStore(listeningDays.subscribe, listeningDays.get);
  const [asking, setAsking] = useState(false);
  const empty = count === 0 && Object.keys(days).length === 0;
  return (
    <Section title="Confidentialité">
      <div className={styles.prose}>
        <p>Il n’y a ni compte, ni publicité. Vos favoris, vos notes, vos versets surlignés, votre progression et vos statistiques restent sur cet appareil.</p>
        <p>Pour écouter en ligne ou télécharger, l’appareil demande les fichiers à notre hébergeur, qui reçoit son adresse IP, comme tout site web.</p>
        <p>Nous comptons les ouvertures et les installations, avec le pays et le type d’appareil. C’est anonyme et sans cookie. Le comptage ne reçoit jamais ce que vous écoutez.</p>
        <p>Supprimer l’application, ou ses données dans le navigateur, efface tout.</p>
      </div>
      <div className={styles.buttons}>
        <Button disabled={empty} onClick={() => setAsking(true)}>
          Effacer mon historique
        </Button>
        <Button onClick={() => navigation.go(DOWNLOADS)}>Gérer les téléchargements</Button>
      </div>
      {empty && <p className={styles.note}>Votre historique est vide.</p>}
      <ConfirmDialog
        open={asking}
        title="Effacer votre historique ?"
        text="Vos écoutes récentes et votre temps d’écoute seront effacés. Vos chapitres écoutés, vos favoris, vos versets surlignés et vos livres téléchargés sont gardés."
        confirmLabel="Effacer"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          clearHistory();
        }}
      />
    </Section>
  );
}

/* ---------- Aide ---------- */

const QUESTIONS: readonly { title: string; text: string }[] = [
  { title: "Écouter sans connexion", text: "Ouvrez un livre en Wi-Fi et touchez Télécharger. Quand il indique « Disponible hors ligne », il s’écoute même en mode avion." },
  { title: "Installer sur iPhone", text: "Dans Safari, touchez Partager, puis « Sur l’écran d’accueil », puis Ajouter. Installez avant de télécharger : les livres gardés dans Safari ne passent pas dans l’application." },
  { title: "Installer sur Android ou ordinateur", text: "Ouvrez le menu du navigateur, puis choisissez Installer." },
  { title: "Reprendre où vous étiez", text: "L’accueil propose le dernier chapitre. Récents, dans le menu, garde l’endroit où vous avez arrêté chacun des autres." },
  { title: "Arrêter l’écoute", text: "Dans le grand lecteur, touchez Arrêter. En pause, vous pouvez aussi toucher la croix de la barre de lecture. Votre position est gardée." },
  { title: "Lire, surligner et partager un verset", text: "Dans le grand lecteur, faites défiler jusqu’à Texte, puis agrandissez-le. Touchez un verset, et ceux qui le suivent si vous voulez, puis Surligner ou Partager. Les versets surlignés sont dans le menu, avec vos favoris." },
  { title: "Agrandir les lettres", text: "Dans le texte agrandi, touchez les deux A, en haut à droite. Vous choisissez la taille et un fond clair ou sombre." },
  { title: "S’endormir en écoutant", text: "Dans le grand lecteur, touchez Minuterie et choisissez une durée, ou la fin du chapitre." },
  { title: "Un livre ne se télécharge pas", text: "Gardez l’application ouverte, vérifiez la connexion et la place restante, puis touchez Réessayer dans Téléchargements." },
];

function Help() {
  return (
    <>
      <div className={styles.questions}>
        {QUESTIONS.map(({ title, text }) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{text}</p>
          </details>
        ))}
      </div>
      <Section title="À propos">
        <div className={styles.prose}>
          <p>Bible audio fait écouter et lire les 66 livres de la Bible en français, dans la version Louis Segond 1910.</p>
          <p>
            Enregistrements et texte :{" "}
            <a href="https://www.wordproject.org/bibles/audio/07_french/index.htm" target="_blank" rel="noreferrer">
              WordProject
            </a>
            . Images : The Metropolitan Museum of Art, New York, domaine public.
          </p>
        </div>
      </Section>
      <Section title="Développé par">
        <p className={styles.author}>Prodige KOSSIGAN</p>
      </Section>
    </>
  );
}

const CONTENT: Readonly<Record<PageId, () => ReactNode>> = {
  recents: Recents,
  stats: Stats,
  news: News,
  favorites: Favorites,
  settings: () => (
    <>
      <AppearancePanel />
      <Listening />
      <Privacy />
      <InstallOffer />
    </>
  ),
  help: Help,
};

/** Écran ouvert depuis le menu. */
export function MenuPage({ id }: { id: PageId }) {
  const Content = CONTENT[id];
  return (
    <>
      <Button variant="quiet" className={shared.back} icon={<ChevronLeftIcon size={20} />} onClick={() => navigation.backTo(LISTEN)}>
        Accueil
      </Button>
      <PageTitle>{PAGES[id].name}</PageTitle>
      <Content />
    </>
  );
}
