import { describe, expect, it, vi } from "vitest";
import { catalog } from "../data";
import { FakeSession, FakeStorage, FakeStore, flush, ref, setup, urlOf } from "./fakes";
import { hasListened, PLAYER_KEY } from "./memory";
import { SILENCE } from "./silence";

type Setup = ReturnType<typeof setup>;

/** Ouvre un chapitre et attend qu'il joue. */
async function playing(options: Parameters<typeof setup>[0] = {}, chapter = ref(43, 3)): Promise<Setup> {
  const s = setup(options);
  await flush();
  s.player.open(chapter);
  await flush();
  s.audio.start();
  return s;
}

const state = (s: Setup) => s.player.getSnapshot();
const stored = (s: Setup) => s.storage.json(PLAYER_KEY);

function remembered(value: unknown): FakeStorage {
  const storage = new FakeStorage();
  storage.values.set(PLAYER_KEY, typeof value === "string" ? value : JSON.stringify(value));
  return storage;
}

describe("instantané", () => {
  it("démarre au repos sur la Genèse, avec la durée du catalogue, sans toucher à l'audio", () => {
    const s = setup();
    expect(state(s)).toMatchObject({
      current: ref(1, 1),
      status: "idle",
      error: null,
      positionSeconds: 0,
      durationSeconds: catalog.durationOf(ref(1, 1)),
      rate: 1,
      autoAdvance: true,
      sleepTimer: null,
      sleepAt: null,
    });
    expect(s.audio.src).toBe("");
    expect(s.storage.values.size).toBe(0);
  });

  it("garde la même référence et ne notifie pas quand rien ne change", async () => {
    const s = await playing();
    const listener = vi.fn();
    s.player.subscribe(listener);
    const before = state(s);
    s.player.play();
    s.player.setRate(1);
    s.player.setAutoAdvance(true);
    s.player.setSleepTimer(null);
    s.audio.emit("playing");
    expect(state(s)).toBe(before);
    expect(listener).not.toHaveBeenCalled();
    s.player.pause();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("notifie la position quatre fois par seconde au plus", async () => {
    const s = await playing();
    const listener = vi.fn();
    s.player.subscribe(listener);
    for (let i = 1; i <= 20; i++) {
      s.clock.advance(50);
      s.audio.at(i / 20);
    }
    expect(listener.mock.calls.length).toBeLessThanOrEqual(4);
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("remplace la durée du catalogue par celle du fichier", async () => {
    const s = await playing();
    expect(state(s).durationSeconds).toBe(200);
  });
});

describe("geste de l'utilisateur et préchargement", () => {
  it("joue un Blob préchargé dans le geste même", async () => {
    const s = setup({ store: new FakeStore(ref(1, 1)) });
    await flush();
    s.player.play();
    expect(s.audio.plays).toEqual(["blob:1"]);
    expect(state(s).status).toBe("loading");
  });

  it("lit en ligne, dans le geste, un chapitre préchargé comme absent", async () => {
    const s = setup();
    await flush();
    s.player.play();
    expect(s.audio.plays).toEqual([urlOf(ref(1, 1))]);
  });

  it("débloque l'élément pendant le geste avant d'attendre le stockage", async () => {
    const s = setup({ store: new FakeStore(ref(43, 3)) });
    s.player.open(ref(43, 3));
    expect(s.audio.plays).toEqual([SILENCE]);
    await flush();
    expect(s.audio.plays).toEqual([SILENCE, "blob:1"]);
  });

  it("changer un réglage à l'arrêt garde la position écrite par un autre onglet", async () => {
    const s = await playing();
    s.player.pause();
    s.storage.values.set(PLAYER_KEY, JSON.stringify({ book: 64, chapter: 1, time: 40, speed: 1, auto: true, listened: true }));
    s.player.setRate(1.5);
    s.player.setAutoAdvance(false);
    expect(stored(s)).toEqual({ book: 64, chapter: 1, time: 40, speed: 1.5, auto: false, listened: true });
  });

  it("ouvre un chapitre à l'instant demandé", async () => {
    const s = setup({ store: new FakeStore(ref(43, 3)) });
    s.player.open(ref(43, 3), 84);
    await flush();
    s.audio.start(270);
    expect(s.audio.currentTime).toBe(84);
    expect(state(s)).toMatchObject({ current: ref(43, 3), positionSeconds: 84 });
    s.player.open(ref(43, 3), 99999);
    expect(state(s).positionSeconds).toBe(0);
  });

  it("ignore les événements du silence", async () => {
    const s = setup({ store: new FakeStore() });
    s.store.mode = "hold";
    s.player.open(ref(43, 3));
    s.audio.start(0.05);
    s.audio.end();
    expect(state(s)).toMatchObject({ current: ref(43, 3), status: "loading", positionSeconds: 0 });
    expect(state(s).durationSeconds).toBe(catalog.durationOf(ref(43, 3)));
  });

  it("enchaîne avec la source préchargée dans le même tour que « ended »", async () => {
    const s = await playing({ store: new FakeStore(ref(43, 3), ref(43, 4)) });
    s.audio.end();
    // Aucune attente : src et play() sont déjà faits.
    expect(s.audio.plays.at(-1)).toBe(s.audio.src);
    expect(s.urls.live.has(s.audio.src)).toBe(true);
    expect(await s.urls.live.get(s.audio.src)?.text()).toBe("43/4");
    expect(state(s).current).toEqual(ref(43, 4));
  });

  it("précharge le précédent : reculer est synchrone", async () => {
    const s = await playing({ store: new FakeStore(ref(43, 2), ref(43, 3)) });
    s.player.previous();
    expect(s.audio.plays.at(-1)).toMatch(/^blob:/);
  });

  it("relit le stockage pour un chapitre téléchargé entre-temps", async () => {
    const s = await playing();
    s.store.saved.add("43/4");
    s.clock.advance(5000);
    s.audio.at(5);
    await flush();
    s.navigator.onLine = false;
    s.audio.end();
    expect(s.audio.src).toMatch(/^blob:/);
  });
});

describe("ouvertures rapides", () => {
  it("seul le dernier chapitre ouvert compte", async () => {
    const s = setup({ store: new FakeStore(ref(2, 1), ref(3, 1), ref(4, 1)) });
    s.store.mode = "hold";
    s.player.open(ref(2, 1));
    s.player.open(ref(3, 1));
    s.player.open(ref(4, 1));
    await s.store.release();
    expect(await s.urls.live.get(s.audio.src)?.text()).toBe("4/1");
    expect(s.urls.created).toBe(1);
    expect(state(s).current).toEqual(ref(4, 1));
  });

  it("une réponse tardive n'écrase pas un chapitre lu entre-temps", async () => {
    const s = setup({ store: new FakeStore(ref(1, 1), ref(40, 1)) });
    await flush();
    s.store.mode = "hold";
    s.player.open(ref(40, 1));
    s.player.open(ref(1, 1));
    await s.store.release();
    s.clock.advance(20_000);
    expect(state(s).current).toEqual(ref(1, 1));
    expect(await s.urls.live.get(s.audio.src)?.text()).toBe("1/1");
  });

  it("une pause pendant l'attente empêche la lecture, play la redemande", async () => {
    const s = setup({ store: new FakeStore(ref(43, 3)) });
    s.store.mode = "hold";
    s.player.open(ref(43, 3));
    s.player.pause();
    await s.store.release();
    expect(state(s).status).toBe("paused");
    expect(s.audio.paused).toBe(true);
    s.player.play();
    expect(s.audio.plays.at(-1)).toMatch(/^blob:/);
  });

  it("ignore le refus AbortError", async () => {
    const s = setup();
    await flush();
    s.audio.refuse = "AbortError";
    s.player.play();
    await flush();
    expect(state(s)).toMatchObject({ status: "loading", error: null });
  });

  it("reste en pause sans erreur après NotAllowedError", async () => {
    const s = setup();
    await flush();
    s.audio.refuse = "NotAllowedError";
    s.player.play();
    await flush();
    expect(state(s)).toMatchObject({ status: "paused", error: null });
  });
});

describe("sources et erreurs", () => {
  it.each([
    ["échoue", "fail"],
    ["ne répond pas", "hold"],
  ] as const)("tente le réseau si le stockage %s", async (_, mode) => {
    const s = setup();
    s.store.mode = mode;
    s.player.open(ref(43, 3));
    await flush();
    s.clock.advance(3000);
    expect(s.audio.src).toBe(urlOf(ref(43, 3)));
  });

  it("signale « offline » hors ligne pour un chapitre non enregistré, et l'efface au retour du réseau sans relancer", async () => {
    const s = setup();
    s.navigator.onLine = false;
    s.player.open(ref(43, 3));
    await flush();
    expect(state(s)).toMatchObject({ status: "error", error: "offline" });
    s.navigator.onLine = true;
    s.window.dispatchEvent(new Event("online"));
    await flush();
    expect(state(s)).toMatchObject({ current: ref(43, 3), status: "idle", error: null });
    expect(s.audio.paused).toBe(true);
    s.player.play();
    await flush();
    expect(s.audio.src).toBe(urlOf(ref(43, 3)));
  });

  it("signale « unavailable » et reprend à la même position", async () => {
    const s = await playing();
    s.audio.at(42);
    s.audio.emit("error");
    expect(state(s)).toMatchObject({ status: "error", error: "unavailable", positionSeconds: 42 });
    s.player.retry();
    await flush();
    s.audio.start();
    expect(s.audio.currentTime).toBe(42);
    expect(state(s)).toMatchObject({ status: "playing", error: null });
  });

  it("signale « offline » quand le flux s'arrête faute de réseau", async () => {
    const s = await playing();
    s.navigator.onLine = false;
    s.audio.emit("waiting");
    expect(state(s)).toMatchObject({ status: "error", error: "offline" });
  });

  it("retry lit le fichier enregistré entre-temps, même hors ligne", async () => {
    const s = setup();
    s.navigator.onLine = false;
    s.player.open(ref(43, 3));
    await flush();
    s.store.saved.add("43/3");
    s.player.retry();
    await flush();
    expect(s.audio.src).toMatch(/^blob:/);
  });

  it("ignore un chapitre inexistant", () => {
    const s = setup();
    s.player.open(ref(99, 1));
    expect(state(s).status).toBe("idle");
  });
});

describe("URL blob", () => {
  it("ne garde que l'URL en cours, sur les 1 189 chapitres", async () => {
    const all = catalog.books.flatMap((book) => catalog.chaptersOf(book.id));
    const s = setup({ store: new FakeStore(...all) });
    await flush();
    s.player.play();
    for (let i = 1; i < all.length; i++) {
      s.audio.start();
      s.audio.end();
      expect([...s.urls.live.keys()]).toEqual([s.audio.src]);
      await flush();
    }
    expect(s.urls.created).toBe(1189);
    expect(state(s).current).toEqual(ref(66, 22));
  });

  it("la libère en passant à une source en ligne ou en erreur", async () => {
    const s = await playing({ store: new FakeStore(ref(43, 3)) });
    s.player.open(ref(1, 1));
    expect(s.urls.live.size).toBe(0);
    s.player.open(ref(43, 3));
    await flush();
    expect(s.urls.live.size).toBe(1);
    s.audio.emit("error");
    expect(s.urls.live.size).toBe(0);
  });
});

describe("navigation et positions", () => {
  it("change de chapitre sans lancer ni arrêter le son", async () => {
    const s = await playing();
    s.player.goTo(ref(8, 2));
    await flush();
    expect(state(s)).toMatchObject({ current: ref(8, 2), status: "loading" });
    s.audio.start();
    s.player.pause();
    const before = state(s);
    s.player.goTo(ref(8, 2));
    s.player.goTo(ref(8, 9));
    expect(state(s)).toBe(before);
    s.player.goTo(ref(19, 23));
    await flush();
    expect(state(s)).toMatchObject({ current: ref(19, 23), status: "paused", positionSeconds: 0 });
  });

  it("précédent et suivant changent de livre et gardent la pause", async () => {
    const s = await playing({}, ref(1, 50));
    s.player.pause();
    const plays = s.audio.plays.length;
    s.player.next();
    await flush();
    expect(state(s)).toMatchObject({ current: ref(2, 1), status: "paused" });
    expect(s.audio.plays.length).toBe(plays);
    s.player.previous();
    expect(state(s).current).toEqual(ref(1, 50));
  });

  it("borne seekTo et skip, avant la fin du chargement compris", async () => {
    const s = setup();
    await flush();
    s.player.open(ref(1, 1));
    s.player.skip(-15);
    expect(state(s).positionSeconds).toBe(0);
    s.player.seekTo(90);
    s.player.skip(15);
    s.player.seekTo(Number.NaN);
    expect(state(s).positionSeconds).toBe(105);
    s.audio.at(0); // Avant les métadonnées : la position demandée ne bouge pas.
    s.audio.start(200);
    expect(s.audio.currentTime).toBe(105);
    s.player.seekTo(9999);
    expect(s.audio.currentTime).toBe(200);
  });

  it("permet de se placer avant la première lecture", async () => {
    const s = setup();
    s.player.seekTo(30);
    await flush();
    s.player.play();
    s.audio.start();
    expect(s.audio.currentTime).toBe(30);
  });

  it("s'arrête proprement à la fin d'Apocalypse 22", async () => {
    const s = await playing({}, ref(66, 22));
    const plays = s.audio.plays.length;
    s.player.next();
    s.audio.end();
    expect(state(s)).toMatchObject({ current: ref(66, 22), status: "paused", error: null });
    expect(s.audio.plays.length).toBe(plays);
    expect(stored(s).time).toBe(0);
  });

  it("sans enchaînement, reste sur le chapitre et le rejoue depuis le début", async () => {
    const s = await playing();
    s.player.setAutoAdvance(false);
    s.audio.end();
    expect(state(s)).toMatchObject({ current: ref(43, 3), status: "paused" });
    s.player.play();
    expect(s.audio.currentTime).toBe(0);
    expect(s.audio.paused).toBe(false);
  });

  it("suit une pause venue du système", async () => {
    const s = await playing();
    s.audio.pause();
    s.audio.emit("pause");
    expect(state(s).status).toBe("paused");
  });

  it("garde la vitesse au changement de source", async () => {
    const s = await playing();
    s.player.setRate(1.5);
    s.audio.end();
    expect(s.audio.playbackRate).toBe(1.5);
    expect(s.audio.defaultPlaybackRate).toBe(1.5);
  });
});

describe("mémoire", () => {
  it("retient chapitre, position, vitesse et enchaînement", async () => {
    const s = await playing();
    s.player.setRate(1.2);
    s.player.setAutoAdvance(false);
    s.audio.at(33);
    s.player.pause();
    const again = setup({ storage: s.storage });
    expect(state(again)).toMatchObject({
      current: ref(43, 3),
      status: "idle",
      positionSeconds: 33,
      rate: 1.2,
      autoAdvance: false,
      sleepTimer: null,
    });
    await flush();
    again.player.play();
    again.audio.start();
    expect(again.audio.currentTime).toBe(33);
    expect(again.audio.playbackRate).toBe(1.2);
  });

  it("sauvegarde toutes les 5 secondes environ, et quand la page est masquée", async () => {
    const s = await playing();
    s.clock.advance(1000);
    s.audio.at(1);
    expect(stored(s).time).toBe(0);
    s.clock.advance(4000);
    s.audio.at(5);
    expect(stored(s).time).toBe(5);
    s.audio.currentTime = 7;
    s.document.set("hidden");
    expect(stored(s).time).toBe(7);
    s.audio.at(8);
    s.window.dispatchEvent(new Event("pagehide"));
    expect(stored(s).time).toBe(8);
  });

  it("un onglet resté au repos n'écrase rien en se fermant", () => {
    const s = setup();
    s.window.dispatchEvent(new Event("pagehide"));
    expect(s.storage.values.size).toBe(0);
  });

  it("ne reprend pas à la dernière seconde", () => {
    const duration = catalog.durationOf(ref(43, 3));
    const s = setup({ storage: remembered({ book: 43, chapter: 3, time: duration - 0.3 }) });
    expect(state(s).positionSeconds).toBe(0);
  });

  it.each(["{pas du JSON", "null", "[1]", '"texte"', '{"book":99,"chapter":1,"time":5,"speed":9,"auto":"oui"}'])(
    "prend les valeurs par défaut pour %s",
    (text) => {
      const s = setup({ storage: remembered(text) });
      expect(state(s)).toMatchObject({ current: ref(1, 1), positionSeconds: 0, rate: 1, autoAdvance: true });
    },
  );

  it("reprend les données de l'ancien lecteur", () => {
    const s = setup({ storage: remembered({ book: 43, chapter: 3, time: 12, speed: "1.5", auto: false }) });
    expect(state(s)).toMatchObject({ current: ref(43, 3), positionSeconds: 12, rate: 1.5, autoAdvance: false });
  });

  it("tolère un stockage indisponible", async () => {
    const storage = new FakeStorage();
    storage.broken = true;
    const s = await playing({ storage });
    s.player.pause();
    expect(state(s).status).toBe("paused");
    expect(hasListened(storage)).toBe(false);
  });

  it("sait si l'utilisateur a déjà écouté", async () => {
    const s = setup();
    await flush();
    s.player.setRate(1.2);
    expect(hasListened(s.storage)).toBe(false);
    s.player.play();
    expect(hasListened(s.storage)).toBe(false);
    s.audio.start();
    expect(hasListened(s.storage)).toBe(true);
    expect(hasListened(setup({ storage: s.storage }).storage)).toBe(true);
  });
});

describe("fermer l'écoute", () => {
  it("coupe le son, vide l'élément, garde la position et le titre", async () => {
    const s = await playing({ store: new FakeStore(ref(43, 3)) });
    s.player.setSleepTimer(15);
    s.audio.at(42);
    s.player.stop();
    expect(state(s)).toMatchObject({ status: "idle", current: ref(43, 3), positionSeconds: 42, sleepTimer: null, sleepAt: null });
    expect(s.audio.paused).toBe(true);
    expect(s.audio.src).toBe("");
    // iOS garde sa carte sur l'écran verrouillé : elle doit nommer le chapitre, pas la page.
    expect(s.session.metadata).toMatchObject({ title: "Jean 3" });
    expect(s.session.playbackState).toBe("none");
    expect(stored(s)).toMatchObject({ book: 43, chapter: 3, time: 42 });

    s.player.play();
    await flush();
    s.audio.start();
    expect(s.audio.currentTime).toBe(42);
    expect(state(s).status).toBe("playing");
    expect(s.session.metadata).toMatchObject({ title: "Jean 3" });
  });

  it("annule un chargement en attente", async () => {
    const s = setup({ store: new FakeStore(ref(43, 3)) });
    s.player.open(ref(43, 3));
    s.player.stop();
    await flush();
    expect(state(s).status).toBe("idle");
    expect(s.audio.paused).toBe(true);
    expect(s.audio.src).toBe("");
  });

  it("après la fin d'un chapitre, repart du début", async () => {
    const s = await playing();
    s.player.setAutoAdvance(false);
    s.audio.end();
    s.player.stop();
    expect(state(s)).toMatchObject({ status: "idle", positionSeconds: 0 });
  });
});

describe("minuterie", () => {
  it.each([15, 30, 45, 60] as const)("met en pause après %i minutes", async (minutes) => {
    const s = await playing();
    s.player.setSleepTimer(minutes);
    expect(state(s)).toMatchObject({ sleepTimer: minutes, sleepAt: s.clock.time + minutes * 60_000 });
    s.clock.advance(minutes * 60_000 - 1);
    expect(state(s).status).toBe("playing");
    s.clock.advance(1);
    expect(state(s)).toMatchObject({ status: "paused", sleepTimer: null, sleepAt: null });
    expect(s.audio.paused).toBe(true);
  });

  it("vérifie l'échéance sur timeupdate quand la minuterie est ralentie", async () => {
    const s = await playing();
    s.player.setSleepTimer(15);
    s.clock.time += 16 * 60_000;
    s.audio.at(10);
    expect(state(s)).toMatchObject({ status: "paused", sleepAt: null });
  });

  it("n'enchaîne pas si l'heure est passée à la fin du chapitre", async () => {
    const s = await playing();
    s.player.setSleepTimer(15);
    s.audio.duration = 200;
    s.clock.time += 16 * 60_000;
    s.audio.end();
    expect(state(s)).toMatchObject({ current: ref(43, 3), status: "paused" });
  });

  it("« fin du chapitre » arrête sans enchaîner, puis se retire", async () => {
    const s = await playing();
    s.player.setSleepTimer("end-of-chapter");
    expect(state(s)).toMatchObject({ sleepTimer: "end-of-chapter", sleepAt: "end-of-chapter" });
    const plays = s.audio.plays.length;
    s.audio.end();
    expect(state(s)).toMatchObject({ current: ref(43, 3), status: "paused", sleepTimer: null, sleepAt: null });
    expect(s.audio.plays.length).toBe(plays);
    expect(stored(s).time).toBe(0);
  });

  it("s'annule, et n'est pas conservée", async () => {
    const s = await playing();
    s.player.setSleepTimer(15);
    s.player.setSleepTimer(null);
    s.clock.advance(3_600_000);
    expect(state(s).status).toBe("playing");
    s.player.setSleepTimer(30);
    s.player.pause();
    expect(state(setup({ storage: s.storage })).sleepTimer).toBeNull();
  });
});

describe("Media Session", () => {
  it("décrit le chapitre et la position", async () => {
    const s = await playing();
    expect(s.session.metadata).toMatchObject({ title: "Jean 3", artist: "Bible Louis Segond 1910" });
    s.player.seekTo(50);
    expect(s.session.position).toEqual({ duration: 200, playbackRate: 1, position: 50 });
    expect(s.session.playbackState).toBe("playing");
  });

  it("répond aux commandes de l'écran verrouillé", async () => {
    const s = await playing();
    s.session.do("pause");
    expect(state(s).status).toBe("paused");
    s.session.do("play");
    expect(s.audio.paused).toBe(false);
    s.session.do("seekto", 100);
    s.session.do("seekforward");
    s.session.do("seekbackward");
    s.session.do("seekbackward");
    expect(s.audio.currentTime).toBe(85);
    s.session.do("nexttrack");
    expect(state(s).current).toEqual(ref(43, 4));
    s.session.do("previoustrack");
    expect(state(s).current).toEqual(ref(43, 3));
  });

  it("ignore les actions non gérées par le navigateur", async () => {
    const session = new FakeSession();
    session.unsupported = ["seekto", "seekforward"];
    const s = await playing({ session });
    expect(session.handlers.has("play")).toBe(true);
    expect(state(s).status).toBe("playing");
  });
});

describe("position retenue tant que le nouveau chapitre n'a pas joué", () => {
  /** Écoute Jean 3 jusqu'à 42 s, puis touche hors ligne un chapitre non enregistré. */
  async function offlineTap(): Promise<Setup> {
    const s = await playing();
    s.audio.at(42);
    s.navigator.onLine = false;
    s.player.open(ref(1, 5));
    await flush();
    return s;
  }

  it("garde la position précédente, avec l'erreur et Réessayer", async () => {
    const s = await offlineTap();
    expect(state(s)).toMatchObject({ current: ref(1, 5), status: "error", error: "offline" });
    expect(stored(s)).toMatchObject({ book: 43, chapter: 3, time: 42 });
    s.window.dispatchEvent(new Event("pagehide"));
    s.player.setRate(1.2);
    expect(stored(s)).toMatchObject({ book: 43, chapter: 3, time: 42, speed: 1.2 });
    expect(state(setup({ storage: s.storage }))).toMatchObject({ current: ref(43, 3), positionSeconds: 42 });
  });

  it("retient le nouveau chapitre dès qu'il joue, après Réessayer", async () => {
    const s = await offlineTap();
    s.navigator.onLine = true;
    s.player.retry();
    await flush();
    expect(stored(s)).toMatchObject({ book: 43, chapter: 3, time: 42 });
    s.audio.start();
    expect(stored(s)).toMatchObject({ book: 1, chapter: 5, time: 0 });
  });

  it("garde le chapitre écouté après plusieurs essais sans son", async () => {
    const s = await offlineTap();
    s.player.open(ref(2, 2));
    s.player.next();
    await flush();
    expect(stored(s)).toMatchObject({ book: 43, chapter: 3, time: 42 });
  });
});

describe("chargement réseau sans progrès", () => {
  async function loading(): Promise<Setup> {
    const s = setup();
    await flush();
    s.player.open(ref(43, 3));
    await flush();
    return s;
  }

  it("mène à une erreur après 20 secondes, et Réessayer relance", async () => {
    const s = await loading();
    s.clock.advance(19_999);
    expect(state(s).status).toBe("loading");
    s.clock.advance(1);
    expect(state(s)).toMatchObject({ status: "error", error: "unavailable" });
    s.player.retry();
    await flush();
    expect(s.audio.src).toBe(urlOf(ref(43, 3)));
    s.audio.start();
    expect(state(s).status).toBe("playing");
  });

  it("repart à chaque progression", async () => {
    const s = await loading();
    for (let i = 0; i < 5; i++) {
      s.clock.advance(15_000);
      s.audio.emit("progress");
    }
    expect(state(s).status).toBe("loading");
    s.clock.advance(20_000);
    expect(state(s).status).toBe("error");
  });

  it("surveille aussi une coupure en cours d'écoute", async () => {
    const s = await playing();
    s.clock.advance(60_000);
    expect(state(s).status).toBe("playing");
    s.audio.emit("waiting");
    s.clock.advance(20_000);
    expect(state(s)).toMatchObject({ status: "error", error: "unavailable" });
  });

  it("s'arrête avec la pause, et ne concerne pas un fichier enregistré", async () => {
    const s = await loading();
    s.player.pause();
    s.clock.advance(60_000);
    expect(state(s).status).toBe("paused");

    const saved = setup({ store: new FakeStore(ref(43, 3)) });
    await flush();
    saved.player.open(ref(43, 3));
    await flush();
    saved.clock.advance(60_000);
    expect(state(saved).status).toBe("loading");
  });

  it("repart de zéro pour chaque nouveau chapitre", async () => {
    const s = await loading();
    s.clock.advance(15_000);
    s.player.next();
    await flush();
    s.clock.advance(15_000);
    expect(state(s).status).toBe("loading");
  });
});
