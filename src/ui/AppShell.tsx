import type { CSSProperties, ReactNode } from "react";
import styles from "./AppShell.module.css";
import { DownloadIcon, HomeIcon, LibraryIcon, SearchIcon } from "./icons";

export type Tab = "listen" | "search" | "library" | "downloads";

const TABS = [
  { id: "listen", label: "Accueil", Icon: HomeIcon },
  { id: "search", label: "Recherche", Icon: SearchIcon },
  { id: "library", label: "Bibliothèque", Icon: LibraryIcon },
  { id: "downloads", label: "Téléchargements", Icon: DownloadIcon },
] as const;

interface NavigationProps {
  current: Tab;
  /** Un téléchargement avance : un point le signale sur l'onglet, avec un texte lu. */
  downloading?: boolean | undefined;
  onNavigate: (tab: Tab) => void;
}

export function Navigation({ current, downloading = false, onNavigate }: NavigationProps) {
  return (
    <nav className={styles.nav} aria-label="Navigation principale">
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={styles.tab}
          aria-current={id === current ? "page" : undefined}
          onClick={() => onNavigate(id)}
        >
          <span className={styles.icon}>
            <Icon />
            {id === "downloads" && downloading && <span className={styles.dot} />}
          </span>
          <span>{label}</span>
          {id === "downloads" && downloading && <span className="sr-only">, en cours</span>}
        </button>
      ))}
    </nav>
  );
}

interface AppShellProps extends NavigationProps {
  /** `OfflineBanner`, quand il n'y a pas de connexion. */
  banner?: ReactNode;
  /** `MiniPlayer`. Absent seulement avant la toute première écoute. */
  player?: ReactNode;
  children: ReactNode;
}

/** Ossature commune : barre d'onglets en bas sur mobile, en haut sur ordinateur, lecteur toujours en bas. */
export function AppShell({ banner, player, children, ...nav }: AppShellProps) {
  return (
    <div className={styles.shell}>
      <a
        className={styles.skip}
        href="#contenu"
        onClick={(event) => {
          // Le hash sert à la navigation : déplacer le focus sans toucher à l'adresse.
          event.preventDefault();
          document.getElementById("contenu")?.focus();
        }}
      >
        Aller au contenu
      </a>
      <header className={styles.bar}>
        <p className={styles.brand}>Bible audio</p>
        <Navigation {...nav} />
      </header>
      {banner}
      <main id="contenu" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      {player && <div className={styles.player}>{player}</div>}
    </div>
  );
}

interface SectionProps {
  title: string;
  /** Lien ou bouton discret à droite du titre. */
  aside?: ReactNode;
  children: ReactNode;
}

export function Section({ title, aside, children }: SectionProps) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Deux colonnes sur ordinateur, une sur mobile. */
export function Columns({ children }: { children: ReactNode }) {
  return <div className={styles.columns}>{children}</div>;
}

/** Titre d'onglet, avec le bouton du menu devant. */
export function PageTitle({ before, children }: { before?: ReactNode; children: string }) {
  const title = <h1 className={styles.pageTitle}>{children}</h1>;
  if (before === undefined) return title;
  return (
    <div className={styles.titleRow}>
      {before}
      {title}
    </div>
  );
}

/** Halo en haut de page, dans la couleur de l'image montrée. */
export function Backdrop({ color }: { color: string }) {
  return <div className={styles.backdrop} style={{ "--tint": color } as CSSProperties} />;
}
