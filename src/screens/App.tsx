import { memo, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useDownloads, useOnline, usePlayer, useReadyCount } from "../app/hooks";
import { DOWNLOADS, LIBRARY, LISTEN, routeTitle, type Route } from "../app/routes";
import { hasActiveDownload } from "../app/selectors";
import { hasStarted, navigation, notice } from "../app/services";
import { AppShell, OfflineBanner, type Tab } from "../ui";
import { Announcer } from "./Announcer";
import { BookScreen } from "./BookScreen";
import { DownloadsScreen } from "./DownloadsScreen";
import { forgetSearch, LibraryScreen } from "./LibraryScreen";
import { ListenScreen } from "./ListenScreen";
import { FullPlayerPanel, PlayerDock, useShownError } from "./PlayerViews";
import styles from "./screens.module.css";
import { UpdateNotice } from "./UpdateNotice";

const TAB_ROUTE: Readonly<Record<Tab, Route>> = { listen: LISTEN, library: LIBRARY, downloads: DOWNLOADS };
const goToTab = (tab: Tab) => {
  forgetSearch();
  navigation.go(TAB_ROUTE[tab]);
};

/** Fondu court au changement d'écran, sans toucher au premier affichage. */
function fadeIn(element: HTMLElement | null): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
}

const Screen = memo(function Screen({ route }: { route: Route }) {
  switch (route.screen) {
    case "listen":
      return <ListenScreen />;
    case "library":
      return <LibraryScreen />;
    case "downloads":
      return <DownloadsScreen />;
    case "book":
      return <BookScreen key={route.book} id={route.book} />;
  }
});

function Banner() {
  return <OfflineBanner readyChapters={useReadyCount()} />;
}

export function App() {
  const { route, hash, player: full, scroll } = useSyncExternalStore(navigation.subscribe, navigation.getSnapshot);
  const online = useOnline();
  const downloading = useDownloads(hasActiveDownload);
  const started = usePlayer(hasStarted);
  const error = useShownError() !== null;
  const message = useSyncExternalStore(notice.subscribe, notice.get);
  const shown = useRef(hash);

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
    if (wasFull.current && !full && document.activeElement === document.body) {
      document.getElementById("contenu")?.focus({ preventScroll: true });
    }
    wasFull.current = full;
  }, [full]);

  return (
    <>
      <AppShell
        current={route.screen === "book" ? "library" : route.screen}
        downloading={downloading}
        onNavigate={goToTab}
        banner={online ? undefined : <Banner />}
        player={started || message !== null ? <PlayerDock /> : undefined}
      >
        <UpdateNotice />
        <Screen route={route} />
        {(error || message !== null) && <div className={styles.clearance} />}
      </AppShell>
      <FullPlayerPanel open={full} />
      <Announcer />
    </>
  );
}
