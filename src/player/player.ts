import { audioUrl as defaultAudioUrl, catalog as defaultCatalog } from "../data";
import type {
  AudioStore,
  Catalog,
  ChapterRef,
  PlaybackRate,
  Player,
  PlayerError,
  PlayerSnapshot,
  SleepTimer,
} from "../types";
import {
  defaultStorage,
  systemClock,
  type AudioElement,
  type Clock,
  type KeyValueStorage,
  type ObjectUrls,
  type PageDocument,
} from "./env";
import { isRate, readMemory, resumable, writeMemory } from "./memory";
import { createPreloader } from "./preload";
import { SILENCE } from "./silence";

export interface PlayerOptions {
  readonly store: AudioStore;
  /** Créé une fois si absent. Il sert pendant toute la vie du lecteur. */
  readonly audio?: AudioElement;
  readonly catalog?: Catalog;
  readonly audioUrl?: (ref: ChapterRef) => string;
  /** Images montrées sur l'écran verrouillé. */
  readonly artworkOf?: (ref: ChapterRef) => MediaImage[];
  readonly storage?: KeyValueStorage | null;
  readonly mediaSession?: MediaSession | null;
  readonly createMetadata?: (init: MediaMetadataInit) => MediaMetadata | null;
  readonly navigator?: { readonly onLine: boolean };
  readonly clock?: Clock;
  readonly urls?: ObjectUrls;
  readonly document?: PageDocument | null;
  readonly window?: EventTarget | null;
}

const ARTIST = "Bible Louis Segond 1910";
const SKIP_SECONDS = 15;
const SAVE_EVERY_MS = 5000;
const POSITION_EVERY_MS = 250;
/** Attente du stockage avant de tenter le réseau ; plus longue hors ligne, faute d'alternative. */
const STORE_TIMEOUT_MS = 3000;
const STORE_TIMEOUT_OFFLINE_MS = 10000;
/** Chargement en ligne sans aucun progrès : le réseau est mort, même si l'appareil se dit connecté. */
const NETWORK_TIMEOUT_MS = 20000;

const same = (a: ChapterRef, b: ChapterRef): boolean => a.book === b.book && a.chapter === b.chapter;

function browserMetadata(init: MediaMetadataInit): MediaMetadata | null {
  return typeof MediaMetadata === "undefined" ? null : new MediaMetadata(init);
}

function newAudio(): AudioElement {
  const element = new Audio();
  element.preload = "auto";
  return element;
}

/**
 * Lecteur de l'application. À créer une seule fois : iOS n'enchaîne écran verrouillé que si le même
 * élément `<audio>` sert du début à la fin.
 *
 * Geste utilisateur : si le Blob du chapitre est déjà en mémoire, `src` et `play()` sont appelés dans
 * le geste même. Sinon l'élément joue d'abord un silence, pendant le geste, ce qui l'autorise à
 * lire ensuite le chapitre quand le stockage a répondu.
 */
export function createPlayer(options: PlayerOptions): Player {
  const catalog = options.catalog ?? defaultCatalog;
  const audio = options.audio ?? newAudio();
  const urlOf = options.audioUrl ?? defaultAudioUrl;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const session = options.mediaSession === undefined ? (globalThis.navigator?.mediaSession ?? null) : options.mediaSession;
  const createMetadata = options.createMetadata ?? browserMetadata;
  const network = options.navigator ?? globalThis.navigator;
  const clock = options.clock ?? systemClock;
  const urls = options.urls ?? URL;
  const doc = options.document === undefined ? (globalThis.document ?? null) : options.document;
  const win = options.window === undefined ? (globalThis.window ?? null) : options.window;

  const preloader = createPreloader(options.store, catalog, clock);
  const listeners = new Set<() => void>();
  const memory = readMemory(storage, catalog);

  let snapshot: PlayerSnapshot = Object.freeze({
    current: memory.ref,
    status: "idle",
    error: null,
    positionSeconds: memory.time,
    durationSeconds: catalog.durationOf(memory.ref),
    rate: memory.rate,
    autoAdvance: memory.auto,
    sleepTimer: null,
    sleepAt: null,
  });

  /** Contenu de l'élément audio. Les événements ne comptent que pour « chapter ». */
  let source: "none" | "unlock" | "chapter" = "none";
  let fromNetwork = false;
  /** URL blob dans l'élément : la seule qui existe. Révoquée dès qu'elle est remplacée. */
  let blobUrl: string | null = null;
  /** Change à chaque chargement : une réponse d'un chargement dépassé est ignorée. */
  let generation = 0;
  /** L'utilisateur veut entendre le son, même si le chargement n'est pas fini. */
  let wanted = false;
  /** Métadonnées reçues : `currentTime` est alors fiable. */
  let ready = false;
  /** Chapitre lu jusqu'au bout sans enchaînement. */
  let finished = false;
  let listened = memory.listened;
  let dirty = false;
  let lastSave = clock.now();
  let lastPosition = 0;
  let sleepHandle: unknown;
  let stallHandle: unknown;
  /** Le chapitre courant a joué, ou c'est celui retrouvé dans la mémoire. */
  let started = true;
  /** Tant que le chapitre courant n'a pas joué : celui qu'on écoutait, seul à retenir. */
  let heard: { readonly ref: ChapterRef; readonly time: number } | null = null;

  /* ---------- Instantané ---------- */

  let depth = 0;
  let changed = false;

  /** Regroupe les changements d'une action en une seule notification. */
  function batch(action: () => void): void {
    depth += 1;
    try {
      action();
    } finally {
      depth -= 1;
      if (depth === 0) {
        watchNetwork();
        if (changed) {
          changed = false;
          for (const listener of [...listeners]) listener();
        }
      }
    }
  }

  function set(patch: Partial<PlayerSnapshot>): void {
    const keys = Object.keys(patch) as (keyof PlayerSnapshot)[];
    if (keys.every((key) => Object.is(patch[key], snapshot[key]))) return;
    snapshot = Object.freeze({ ...snapshot, ...patch });
    changed = true;
  }

  /* ---------- Réseau muet ---------- */

  function stopWatching(): void {
    clock.clearTimeout(stallHandle);
    stallHandle = undefined;
  }

  /** Le délai court seulement pendant un chargement en ligne. */
  function watchNetwork(): void {
    if (source !== "chapter" || !fromNetwork || snapshot.status !== "loading") return stopWatching();
    stallHandle ??= clock.setTimeout(
      () => batch(() => fail(network.onLine ? "unavailable" : "offline")),
      NETWORK_TIMEOUT_MS,
    );
  }

  /* ---------- Mémoire ---------- */

  const time = (): number => (source === "chapter" && ready ? audio.currentTime : snapshot.positionSeconds);

  function save(): void {
    lastSave = clock.now();
    dirty = false;
    writeMemory(storage, {
      ref: heard?.ref ?? snapshot.current,
      time: heard?.time ?? (finished ? 0 : resumable(time(), snapshot.durationSeconds)),
      rate: snapshot.rate,
      auto: snapshot.autoAdvance,
      listened,
    });
  }

  /** Réglage changé sans écoute : la position enregistrée peut venir d'un autre onglet, on la garde. */
  function saveSettings(): void {
    if (snapshot.status === "playing") return save();
    writeMemory(storage, { ...readMemory(storage, catalog), rate: snapshot.rate, auto: snapshot.autoAdvance });
  }

  /* ---------- Media Session ---------- */

  function media(action: (session: MediaSession) => void): void {
    if (session === null) return;
    try {
      action(session);
    } catch {
      // Fonction non gérée par ce navigateur.
    }
  }

  function showMetadata(ref: ChapterRef): void {
    media((s) => {
      const album = catalog.book(ref.book)?.name ?? "";
      const metadata = createMetadata({ title: catalog.label(ref), artist: ARTIST, album, artwork: options.artworkOf?.(ref) ?? [] });
      if (metadata !== null) s.metadata = metadata;
    });
  }

  function showPosition(): void {
    media((s) => {
      s.playbackState = snapshot.status === "playing" || snapshot.status === "loading" ? "playing" : "paused";
    });
    media((s) => {
      const duration = snapshot.durationSeconds;
      s.setPositionState({ duration, playbackRate: snapshot.rate, position: Math.min(time(), duration) });
    });
  }

  /* ---------- Source ---------- */

  function setSource(url: string | null, isBlob = false): void {
    const old = blobUrl;
    if (url === null) {
      audio.removeAttribute("src");
      audio.load();
    } else {
      audio.src = url;
    }
    blobUrl = isBlob ? url : null;
    if (old !== null && old !== blobUrl) urls.revokeObjectURL(old);
  }

  function fail(error: PlayerError): void {
    generation += 1;
    wanted = false;
    const position = time();
    source = "none";
    ready = false;
    preloader.forget(snapshot.current); // `retry` relira le stockage.
    audio.pause();
    setSource(null);
    set({ status: "error", error, positionSeconds: position });
    showPosition();
    save();
  }

  function playElement(): void {
    const attempt = generation;
    const refused = (reason: unknown) =>
      batch(() => {
        const name = (reason as { name?: unknown } | null)?.name;
        if (attempt !== generation || name === "AbortError") return;
        if (name === "NotAllowedError") {
          wanted = false;
          set({ status: "paused" });
          showPosition();
        } else {
          fail(fromNetwork && !network.onLine ? "offline" : "unavailable");
        }
      });
    audio.play().catch(refused);
  }

  /** Autorise l'élément pendant le geste, avant d'attendre le stockage. */
  function unlock(): void {
    source = "unlock";
    setSource(SILENCE);
    audio.play().catch(() => {});
  }

  function attach(blob: Blob | null): void {
    ready = false;
    fromNetwork = blob === null;
    if (blob === null && !network.onLine) {
      fail("offline");
      return;
    }
    if (blob === null) setSource(urlOf(snapshot.current));
    else setSource(urls.createObjectURL(blob), true);
    source = "chapter";
    audio.playbackRate = audio.defaultPlaybackRate = snapshot.rate;
    set({ status: wanted ? "loading" : "paused" });
    showPosition();
    if (wanted) playElement();
  }

  /** Attache la source du chapitre courant : tout de suite si possible, sinon après le stockage. */
  function connect(gesture: boolean): void {
    const ref = snapshot.current;
    const known = preloader.peek(ref);
    if (known?.blob) return attach(known.blob);
    if (known?.blob === null && network.onLine) return attach(null);

    const attempt = generation;
    ready = false;
    if (gesture && wanted) {
      unlock();
    } else {
      audio.pause();
      source = "none";
    }
    set({ status: wanted ? "loading" : "paused" });
    const timeout = network.onLine ? STORE_TIMEOUT_MS : STORE_TIMEOUT_OFFLINE_MS;
    preloader.fetch(ref, timeout, (blob) =>
      batch(() => {
        if (attempt === generation) attach(blob);
      }),
    );
  }

  function load(ref: ChapterRef, position: number, play: boolean, gesture: boolean): void {
    generation += 1;
    stopWatching(); // Chaque chargement a droit au délai entier.
    if (!same(ref, snapshot.current)) {
      if (started) {
        heard = { ref: snapshot.current, time: finished ? 0 : resumable(time(), snapshot.durationSeconds) };
      }
      started = false;
    }
    const current = same(ref, snapshot.current) ? snapshot.current : Object.freeze({ book: ref.book, chapter: ref.chapter });
    wanted = play;
    finished = false;
    ready = false;
    // L'ancien chapitre ne doit plus pouvoir écrire sa position dans le nouveau.
    source = "none";
    set({
      current,
      error: null,
      positionSeconds: position,
      durationSeconds: catalog.durationOf(current),
    });
    showMetadata(current);
    connect(gesture);
    preloader.around(current);
    save();
  }

  /* ---------- Commandes ---------- */

  function play(): void {
    checkSleep();
    if (snapshot.status === "error") return load(snapshot.current, snapshot.positionSeconds, true, true);
    if (snapshot.status === "idle") return load(snapshot.current, snapshot.positionSeconds, true, true);
    if (source !== "chapter") {
      // Stockage encore attendu : ce geste-ci autorise aussi la lecture.
      if (wanted) return;
      wanted = true;
      unlock();
      set({ status: "loading" });
      return;
    }
    wanted = true;
    if (finished) {
      finished = false;
      audio.currentTime = 0;
      set({ positionSeconds: 0 });
    }
    if (audio.paused) {
      set({ status: "loading" });
      playElement();
    }
  }

  function pause(): void {
    if (snapshot.status === "idle" || snapshot.status === "error") return;
    wanted = false;
    set({ status: "paused", positionSeconds: time() });
    audio.pause();
    showPosition();
    save();
  }

  function stop(): void {
    generation += 1;
    clearSleep();
    const position = finished ? 0 : resumable(time(), snapshot.durationSeconds);
    wanted = false;
    finished = false;
    ready = false;
    source = "none";
    audio.pause();
    setSource(null);
    set({ status: "idle", error: null, positionSeconds: position });
    save();
    // Le titre reste : iOS garde sa carte sur l'écran verrouillé, et y mettrait sinon le nom de la page.
    media((s) => {
      s.playbackState = "none";
    });
    media((s) => s.setPositionState());
  }

  function go(ref: ChapterRef | undefined): void {
    if (ref !== undefined) load(ref, 0, wanted, true);
  }

  function seekTo(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const position = Math.min(Math.max(seconds, 0), snapshot.durationSeconds);
    finished = false;
    dirty = true;
    set({ positionSeconds: position });
    if (source === "chapter" && ready) audio.currentTime = position;
    showPosition();
    save();
  }

  const skip = (seconds: number): void => seekTo(time() + seconds);

  /* ---------- Minuterie ---------- */

  function clearSleep(): void {
    clock.clearTimeout(sleepHandle);
    sleepHandle = undefined;
    set({ sleepTimer: null, sleepAt: null });
  }

  function armSleep(at: number): void {
    sleepHandle = clock.setTimeout(() => batch(checkSleep), Math.max(0, at - clock.now()));
  }

  /** Arrête la lecture si l'heure est passée. Renvoie vrai dans ce cas. */
  function checkSleep(): boolean {
    const at = snapshot.sleepAt;
    if (typeof at !== "number" || clock.now() < at) return false;
    clearSleep();
    pause();
    return true;
  }

  function setSleepTimer(timer: SleepTimer | null): void {
    clearSleep();
    if (timer === null) return;
    const at = timer === "end-of-chapter" ? timer : clock.now() + timer * 60_000;
    set({ sleepTimer: timer, sleepAt: at });
    if (typeof at === "number") armSleep(at);
  }

  /* ---------- Événements de l'élément audio ---------- */

  function on(type: string, handler: () => void): void {
    audio.addEventListener(type, () =>
      batch(() => {
        if (source === "chapter") handler();
      }),
    );
  }

  on("progress", stopWatching); // Relancé aussitôt par `batch` si le chargement continue.
  on("loadedmetadata", () => {
    stopWatching();
    ready = true;
    const duration = audio.duration;
    if (Number.isFinite(duration) && duration > 0) set({ durationSeconds: duration });
    const position = Math.min(snapshot.positionSeconds, snapshot.durationSeconds);
    set({ positionSeconds: position });
    if (position > 0) audio.currentTime = position;
    showPosition();
  });
  on("durationchange", () => {
    const duration = audio.duration;
    if (ready && Number.isFinite(duration) && duration > 0) set({ durationSeconds: duration });
  });
  on("timeupdate", () => {
    if (checkSleep() || !ready || finished) return;
    const now = clock.now();
    dirty = true;
    if (now - lastPosition >= POSITION_EVERY_MS) {
      lastPosition = now;
      set({ positionSeconds: audio.currentTime });
      showPosition();
    }
    if (now - lastSave >= SAVE_EVERY_MS) {
      save();
      preloader.around(snapshot.current);
    }
  });
  on("play", () => {
    // Lecture relancée par le système.
    if (audio.paused) return;
    wanted = true;
    if (snapshot.status === "paused") set({ status: "loading" });
  });
  on("playing", () => {
    if (audio.paused) return;
    wanted = true;
    set({ status: "playing", error: null });
    showPosition();
    if (!started || !listened) {
      started = true;
      heard = null;
      listened = true;
      save();
    }
  });
  on("pause", () => {
    // Pause venue du système (appel, casque débranché). La fin du chapitre est traitée par « ended ».
    if (!audio.paused || audio.ended) return;
    wanted = false;
    set({ status: "paused", positionSeconds: time() });
    showPosition();
    save();
  });
  on("waiting", () => {
    if (fromNetwork && !network.onLine) return fail("offline");
    if (wanted) set({ status: "loading" });
  });
  on("error", () => fail(fromNetwork && !network.onLine ? "offline" : "unavailable"));
  on("ended", () => {
    const timedOut = checkSleep();
    const endOfChapter = snapshot.sleepTimer === "end-of-chapter";
    if (endOfChapter) clearSleep();
    const next = catalog.next(snapshot.current);
    if (wanted && !timedOut && !endOfChapter && snapshot.autoAdvance && next !== undefined) {
      load(next, 0, true, false);
      return;
    }
    wanted = false;
    finished = true;
    set({ status: "paused", positionSeconds: snapshot.durationSeconds });
    showPosition();
    save();
  });

  /* ---------- Page, réseau, écran verrouillé ---------- */

  const saveIfDirty = () => {
    if (dirty || snapshot.status === "playing") save();
  };
  doc?.addEventListener("visibilitychange", () =>
    batch(() => {
      if (doc.visibilityState === "hidden") saveIfDirty();
      else checkSleep();
    }),
  );
  win?.addEventListener("pagehide", saveIfDirty);
  // Au retour du réseau, « hors ligne » n'est plus vrai. Le son ne repart jamais tout seul.
  win?.addEventListener("online", () =>
    batch(() => {
      if (snapshot.error === "offline") set({ status: "idle", error: null });
    }),
  );
  win?.addEventListener("offline", () =>
    batch(() => {
      if (source === "chapter" && fromNetwork && snapshot.status === "loading") fail("offline");
    }),
  );

  const actions: [MediaSessionAction, (details: MediaSessionActionDetails) => void][] = [
    ["play", () => play()],
    ["pause", () => pause()],
    ["previoustrack", () => go(catalog.previous(snapshot.current))],
    ["nexttrack", () => go(catalog.next(snapshot.current))],
    ["seekbackward", () => skip(-SKIP_SECONDS)],
    ["seekforward", () => skip(SKIP_SECONDS)],
    ["seekto", (details) => (details.seekTime === undefined ? undefined : seekTo(details.seekTime))],
  ];
  for (const [name, handler] of actions) {
    media((s) => s.setActionHandler(name, (details) => batch(() => handler(details))));
  }

  preloader.around(snapshot.current);

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    open: (ref, atSeconds = 0) =>
      batch(() => {
        if (catalog.isValid(ref)) load(ref, resumable(atSeconds, catalog.durationOf(ref)), true, true);
      }),
    play: () => batch(play),
    pause: () => batch(pause),
    stop: () => batch(stop),
    retry: () =>
      batch(() => {
        if (snapshot.status === "error") play();
      }),
    goTo: (ref) => batch(() => !same(ref, snapshot.current) && catalog.isValid(ref) && go(ref)),
    next: () => batch(() => go(catalog.next(snapshot.current))),
    previous: () => batch(() => go(catalog.previous(snapshot.current))),
    seekTo: (seconds) => batch(() => seekTo(seconds)),
    skip: (seconds) => batch(() => skip(seconds)),
    setRate: (rate: PlaybackRate) =>
      batch(() => {
        if (!isRate(rate)) return;
        audio.playbackRate = audio.defaultPlaybackRate = rate;
        set({ rate });
        showPosition();
        saveSettings();
      }),
    setAutoAdvance: (autoAdvance) =>
      batch(() => {
        set({ autoAdvance });
        saveSettings();
      }),
    setSleepTimer: (timer) => batch(() => setSleepTimer(timer)),
  };
}
