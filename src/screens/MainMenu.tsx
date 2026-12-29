import { useSyncExternalStore, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { usePlayer } from "../app/hooks";
import { hasNews, newsSeen } from "../app/news";
import { PAGES, routeHash, type PageId, type Route } from "../app/routes";
import { hasStarted, menuOpen, navigation, notice } from "../app/services";
import { CloseIcon, Dialog, HelpIcon, IconButton, MenuIcon, NewsIcon, RecentIcon, SettingsIcon, ShareIcon, StarIcon, StatsIcon } from "../ui";
import styles from "./MainMenu.module.css";

const ITEMS: readonly { id: PageId; Icon: ComponentType }[] = [
  { id: "stats", Icon: StatsIcon },
  { id: "recents", Icon: RecentIcon },
  { id: "favorites", Icon: StarIcon },
  { id: "news", Icon: NewsIcon },
  { id: "settings", Icon: SettingsIcon },
  { id: "help", Icon: HelpIcon },
];

/** Rien n'est « nouveau » pour qui ouvre l'application la première fois. */
function useNews(): boolean {
  const started = usePlayer(hasStarted);
  useSyncExternalStore(newsSeen.subscribe, newsSeen.get);
  return started && hasNews();
}

const close = () => menuOpen.set(false);

/** Le menu se ferme vraiment avant le changement d'écran : ouvert, il empêcherait le focus d'aller au contenu. */
function goTo(id: PageId): void {
  flushSync(close);
  navigation.go({ screen: id });
}

async function share(): Promise<void> {
  const url = new URL("/presentation/", location.origin).href;
  // Directement dans le geste : le téléphone refuse sinon d'ouvrir son panneau de partage.
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "Bible audio", text: "La Bible à écouter en français, avec ou sans connexion.", url });
      close();
      return;
    } catch (reason) {
      // Panneau refermé sans choisir : ce n'est pas un échec.
      if ((reason as { name?: unknown } | null)?.name === "AbortError") return;
    }
  }
  close();
  try {
    await navigator.clipboard.writeText(url);
    notice.set({ title: "Lien copié", text: "Collez-le dans un message pour partager l’application." });
  } catch {
    notice.set({ title: "Partagez cette adresse", text: url });
  }
}

export function MenuButton() {
  const news = useNews();
  return (
    <button type="button" className={styles.open} aria-label={news ? "Menu, une nouveauté" : "Menu"} aria-haspopup="dialog" onClick={() => menuOpen.set(true)}>
      <MenuIcon />
      {news && <span className={styles.dot} />}
    </button>
  );
}

export function MainMenu({ route }: { route: Route }) {
  const open = useSyncExternalStore(menuOpen.subscribe, menuOpen.get);
  const news = useNews();
  const here = routeHash(route);
  return (
    <Dialog open={open} onClose={close} shape="side" label="Menu">
      <div className={styles.head}>
        <img src="/icon.svg" width="52" height="52" alt="" className={styles.logo} />
        <div>
          <p className={styles.name}>Bible audio</p>
          <p className={styles.sub}>Louis Segond 1910</p>
        </div>
        <IconButton label="Fermer le menu" onClick={close}>
          <CloseIcon />
        </IconButton>
      </div>
      <nav aria-label="Menu">
        <ul className={styles.list}>
          {ITEMS.map(({ id, Icon }) => (
            <li key={id}>
              <button type="button" className={styles.item} aria-current={PAGES[id].hash === here ? "page" : undefined} onClick={() => goTo(id)}>
                <Icon />
                <span className={styles.label}>{PAGES[id].name}</span>
                {id === "news" && news && <span className={styles.badge}>Nouveau</span>}
              </button>
            </li>
          ))}
          <li className={styles.apart}>
            <button type="button" className={styles.item} onClick={() => void share()}>
              <ShareIcon />
              <span className={styles.label}>Partager l’application</span>
            </button>
          </li>
        </ul>
      </nav>
    </Dialog>
  );
}
