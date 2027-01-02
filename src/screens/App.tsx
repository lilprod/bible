import { memo, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useDownloads, useOnline, useReadyCount } from "../app/hooks";
import { DOWNLOADS, LIBRARY, LISTEN, routeTitle, SEARCH, type Route } from "../app/routes";
import { hasActiveDownload } from "../app/selectors";
import { menuOpen, navigation, notice } from "../app/services";
import { AppShell, OfflineBanner, type Tab } from "../ui";
import { Announcer } from "./Announcer";
import { BookScreen } from "./BookScreen";
import { DownloadsScreen } from "./DownloadsScreen";
import { forgetFilters } from "./filters";
import { LibraryScreen } from "./LibraryScreen";
import { ListenScreen } from "./ListenScreen";
import { MainMenu } from "./MainMenu";
import { MenuPage } from "./MenuPages";
import { FullPlayerPanel, PlayerDock, useBarShown, useShownError } from "./PlayerViews";
import { SearchScreen, SectionScreen } from "./SearchScreen";
import { ThemeScreen } from "./Passages";
import styles from "./screens.module.css";
import { UpdateNotice } from "./UpdateNotice";

const TAB_ROUTE: Readonly<Record<Tab, Route>> = { listen: LISTEN, search: SEARCH, library: LIBRARY, downloads: DOWNLOADS };
const goToTab = (tab: Tab) => {
  forgetFilters();
  navigation.go(TAB_ROUTE[tab]);
};

/** Onglet allumé. Les écrans du menu dépendent de l'accueil. */
function tabOf({ screen }: Route): Tab {
  if (screen === "book") return "library";
  if (screen === "section" || screen === "theme") return "search";
  return screen === "search" || screen === "library" || screen === "downloads" ? screen : "listen";
}

/** Fondu court au changement d'écran, sans toucher au premier affichage. */
function fadeIn(element: HTMLElement | null): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
}

const Screen = memo(function Screen({ route }: { route: Route }) {
  switch (route.screen) {
    case "listen":
      return <ListenScreen />;
    case "search":
      return <SearchScreen />;
    case "section":
      return <SectionScreen id={route.section} />;
    case "theme":
      return <ThemeScreen key={route.theme} id={route.theme} />;
    case "library":
      return <LibraryScreen />;
    case "downloads":
      return <DownloadsScreen />;
    case "book":
      return <BookScreen key={route.book} id={route.book} />;
    default:
      return <MenuPage id={route.screen} />;
  }
});

function Banner() {
  return <OfflineBanner readyChapters={useReadyCount()} />;
}

export function App() {
  const { route, hash, player: full, scroll } = useSyncExternalStore(navigation.subscribe, navigation.getSnapshot);
  const online = useOnline();
  const downloading = useDownloads(hasActiveDownload);
  const barShown = useBarShown();
  const error = useShownError() !== null;
  const message = useSyncExternalStore(notice.subscribe, notice.get);
  const shown = useRef(hash);

  // Retour du navigateur avec le menu ouvert : il ne reste pas posé sur un autre écran.
  useEffect(() => () => menuOpen.set(false), [hash, full]);

  useLayoutEffect(() => {
    document.title = routeTitle(route);
    if (shown.current === hash) return;
    shown.current = hash;
    const content = document.getElementById("contenu");
    content?.focus({ preventScroll: true });
    window.scrollTo(0, scroll);
    fadeIn(content);
    // `scroll` n'est lu qu'au changement d'écran.
  }, [hash, route]); // eslint-disable-line react-hooks/exhaustive-deps

  // Le bouton qui avait ouvert le lecteur peut avoir disparu : le focus revient au contenu.
  const wasFull = useRef(full);
  useEffect(() => {
    const active = document.activeElement;
    const lost = active === document.body || active?.closest("dialog:not([open])");
    if (wasFull.current && !full && lost) {
      document.getElementById("contenu")?.focus({ preventScroll: true });
    }
    wasFull.current = full;
  }, [full]);

  return (
    <>
      <AppShell
        current={tabOf(route)}
        downloading={downloading}
        onNavigate={goToTab}
        banner={online ? undefined : <Banner />}
        player={barShown || message !== null ? <PlayerDock /> : undefined}
      >
        <UpdateNotice />
        <Screen route={route} />
        {(error || message !== null) && <div className={styles.clearance} />}
      </AppShell>
      <MainMenu route={route} />
      <FullPlayerPanel open={full} />
      <Announcer />
    </>
  );
}
