import { IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Offline } from "./index";
import { FakeBrowser, ruth, settle, SIZE, statuses } from "./testing";

let browser: FakeBrowser;

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", new EventTarget());
  browser = new FakeBrowser();
});

afterEach(() => {
  browser.closeAll();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Les écritures de MP3 échouent tant que `failing.current` est vrai. */
function breakAudioWrites(fail: (store: IDBObjectStore) => void) {
  const failing = { current: true };
  const put = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value, key) {
    const request = put.call(this, value, key);
    if (failing.current && this.name === "audio") fail(this);
    return request;
  });
  return failing;
}

const quotaExceeded = () => {
  throw new DOMException("plein", "QuotaExceededError");
};

async function complete(...chapters: number[]): Promise<void> {
  for (const chapter of chapters) browser.server.chapter(chapter).complete();
  await settle();
}

async function deleteAudio(key: string): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve) => {
    const request = browser.indexedDB.open("bible-audio");
    request.onsuccess = () => resolve(request.result);
  });
  await new Promise<void>((resolve) => {
    const tx = db.transaction("audio", "readwrite");
    tx.objectStore("audio").delete(key);
    tx.oncomplete = () => resolve();
  });
  db.close();
}

const bytesOf = async (tab: Offline, chapter: number) => (await tab.audio.get({ book: 8, chapter }))?.size;

describe("file", () => {
  it("télécharge dans l'ordre d'ajout, deux chapitres à la fois", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(3, 1));
    await tab.downloads.enqueue(ruth(4, 2));
    await settle();
    expect(browser.server.keys).toEqual(["8/3", "8/1"]);
    expect(statuses(tab, 3, 1, 4, 2)).toEqual(["downloading:0", "downloading:0", "queued", "queued"]);

    await complete(1);
    expect(browser.server.keys).toEqual(["8/3", "8/1", "8/4"]);
    await complete(3);
    await complete(4, 2);
    expect(browser.server.keys).toEqual(["8/3", "8/1", "8/4", "8/2"]);
    expect(statuses(tab, 1, 2, 3, 4)).toEqual(["ready", "ready", "ready", "ready"]);
  });

  it("enregistre le MP3 reçu, relu après redémarrage", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    tab.dispose();

    const reopened = await browser.start();
    expect(statuses(reopened, 1)).toEqual(["ready"]);
    const blob = await reopened.audio.get({ book: 8, chapter: 1 });
    expect(blob?.type).toBe("audio/mpeg");
    expect(new Uint8Array((await blob?.arrayBuffer()) ?? [])).toEqual(new Uint8Array(SIZE).fill("1".charCodeAt(0)));
    expect(await reopened.audio.get({ book: 8, chapter: 2 })).toBeUndefined();
  });

  it("ignore les doublons et les chapitres prêts", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 1, 2));
    await tab.downloads.enqueue(ruth(2, 1));
    await settle();
    await complete(1, 2);
    await tab.downloads.enqueue(ruth(1, 2));
    await settle();
    expect(browser.server.keys).toEqual(["8/1", "8/2"]);
  });

  it("ignore un chapitre inexistant", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(99));
    expect(tab.downloads.getSnapshot().chapters.size).toBe(0);
  });

  it("démarre une seule fois, et tout seul si une commande arrive avant", async () => {
    const tab = browser.open();
    await Promise.all([tab.downloads.enqueue(ruth(1)), tab.downloads.start(), tab.downloads.start()]);
    await settle();
    expect(browser.server.keys).toEqual(["8/1"]);
  });
});

describe("instantané et progression", () => {
  it("garde la même référence tant que rien ne change, une nouvelle sinon", async () => {
    const tab = await browser.start();
    const { getSnapshot, subscribe } = tab.downloads;
    const listener = vi.fn();
    subscribe(listener);
    const empty = getSnapshot();
    await tab.downloads.enqueue([]);
    await tab.downloads.resume();
    await settle();
    expect(getSnapshot()).toBe(empty);
    expect(listener).not.toHaveBeenCalled();

    await tab.downloads.enqueue(ruth(1));
    await settle();
    const downloading = getSnapshot();
    expect(downloading).not.toBe(empty);
    expect(empty.chapters.size).toBe(0);
    await tab.downloads.enqueue(ruth(1));
    await settle();
    expect(getSnapshot()).toBe(downloading);
  });

  it("annonce les octets reçus, au plus quatre fois par seconde", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await browser.clock.advance(1_000);
    const seen: string[] = [];
    tab.downloads.subscribe(() => seen.push(...statuses(tab, 1)));
    for (let i = 0; i < 50; i += 1) {
      browser.server.chapter(1).send(1);
      await browser.clock.advance(20);
    }
    expect(seen.length).toBeGreaterThanOrEqual(3);
    expect(seen.length).toBeLessThanOrEqual(5);
    await browser.clock.advance(250);
    expect(statuses(tab, 1)).toEqual(["downloading:50"]);
  });

  it("n'annonce « ready » qu'une fois le MP3 lisible", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    const sizes: Promise<number | undefined>[] = [];
    tab.downloads.subscribe(() => {
      if (statuses(tab, 1)[0] === "ready") sizes.push(bytesOf(tab, 1));
    });
    await complete(1);
    expect(await Promise.all(sizes)).toEqual([SIZE]);
  });
});

describe("erreurs du réseau et du serveur", () => {
  it("réessaie après une coupure, de plus en plus tard, puis échoue si l'appareil est en ligne", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    for (const [count, delay] of [[1, 1_000], [2, 4_000], [3, 15_000]] as const) {
      browser.server.chapter(1).send(10);
      await settle();
      browser.server.chapter(1).cut();
      await browser.clock.advance(delay - 1);
      expect(browser.server.requests).toHaveLength(count);
      await browser.clock.advance(1);
      expect(browser.server.requests).toHaveLength(count + 1);
    }
    browser.server.chapter(1).cut();
    await settle();
    expect(statuses(tab, 1)).toEqual(["failed:network"]);
    expect(tab.downloads.getSnapshot().paused).toBeNull();

    // « online » suffit à le reprendre, sans action de l'utilisateur.
    await browser.setOnline(true);
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["ready"]);
  });

  it("se met en pause hors ligne et reprend au retour du réseau", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2, 3));
    await settle();
    browser.online = false;
    browser.server.chapter(1).cut();
    await settle();
    expect(tab.downloads.getSnapshot().paused).toBe("offline");
    expect(statuses(tab, 1, 2, 3)).toEqual(["queued", "queued", "queued"]);
    expect(browser.server.requests).toHaveLength(2);

    await browser.setOnline(true);
    expect(tab.downloads.getSnapshot().paused).toBeNull();
    expect(browser.server.keys.slice(2)).toEqual(["8/1", "8/2"]);
    await complete(1, 2);
    await complete(3);
    expect(statuses(tab, 1, 2, 3)).toEqual(["ready", "ready", "ready"]);
  });

  it("l'événement « offline » interrompt aussi une nouvelle tentative en attente", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    browser.server.chapter(1).cut();
    await settle();
    await browser.setOnline(false);
    await browser.clock.advance(60_000);
    expect(browser.server.requests).toHaveLength(1);
    expect(tab.downloads.getSnapshot().paused).toBe("offline");
  });

  it("considère comme coupée une connexion muette", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    browser.server.chapter(1).send(10);
    await browser.clock.advance(29_000);
    expect(browser.server.requests).toHaveLength(1);
    await browser.clock.advance(2_000);
    expect(browser.server.requests).toHaveLength(2);
    expect(browser.server.requests[0]?.signal.aborted).toBe(true);
  });

  it("ne réessaie pas un 404, continue la file, et le relance à la demande", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2, 3));
    await settle();
    browser.server.chapter(1).respond(404);
    await browser.clock.advance(60_000 / 3);
    expect(statuses(tab, 1)).toEqual(["failed:server"]);
    expect(browser.server.keys).toEqual(["8/1", "8/2", "8/3"]);
    await browser.setOnline(true);
    expect(statuses(tab, 1)).toEqual(["failed:server"]);

    await complete(2, 3);
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    expect(statuses(tab, 1, 2, 3)).toEqual(["ready", "ready", "ready"]);
  });

  it("réessaie un 503", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    browser.server.chapter(1).respond(503);
    await browser.clock.advance(1_000);
    expect(browser.server.requests).toHaveLength(2);
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["ready"]);
  });

  it("respecte Retry-After sur un 429", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    browser.server.chapter(1).respond(429, { "Retry-After": "20" });
    await browser.clock.advance(19_999);
    expect(browser.server.requests).toHaveLength(1);
    await browser.clock.advance(1);
    expect(browser.server.requests).toHaveLength(2);
    expect(statuses(tab, 1)).toEqual(["downloading:0"]);
  });

  it.each([SIZE - 1, SIZE + 1])("refuse un fichier de %i octets sans rien conserver", async (bytes) => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    browser.server.chapter(1).complete(bytes);
    await browser.clock.advance(20_000);
    expect(statuses(tab, 1)).toEqual(["failed:corrupt"]);
    expect(browser.server.requests).toHaveLength(1);
    expect(await bytesOf(tab, 1)).toBeUndefined();
    expect((await tab.downloads.storage()).audioBytes).toBe(0);
  });
});

describe("coupure que l'appareil ne voit pas", () => {
  it("réessaie tout seul après une minute, application ouverte", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    for (let i = 0; i < 10 && statuses(tab, 1)[0] !== "failed:network"; i += 1) {
      browser.server.chapter(1).cut();
      await browser.clock.advance(15_000);
    }
    expect(statuses(tab, 1)).toEqual(["failed:network"]);
    const before = browser.server.requests.length;
    await browser.clock.advance(60_000);
    expect(browser.server.requests.length).toBe(before + 1);
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["ready"]);
  });
});

describe("stockage", () => {
  it("plein : toute la file en pause sans rien perdre, puis reprise après une suppression", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    const failing = breakAudioWrites(quotaExceeded);
    await tab.downloads.enqueue(ruth(2, 3, 4));
    await settle();
    await complete(2);
    expect(tab.downloads.getSnapshot().paused).toBe("storage-full");
    expect(statuses(tab, 1, 2, 3, 4)).toEqual(["ready", "queued", "queued", "queued"]);
    expect(browser.server.chapter(3).signal.aborted).toBe(true);
    await browser.setOnline(true);
    expect(browser.server.requests).toHaveLength(3);

    failing.current = false;
    await tab.downloads.remove(ruth(1));
    await settle();
    expect(tab.downloads.getSnapshot().paused).toBeNull();
    await complete(2, 3);
    await complete(4);
    expect(statuses(tab, 1, 2, 3, 4)).toEqual(["-", "ready", "ready", "ready"]);
  });

  it("plein au point de ne pas pouvoir enregistrer la pause : la file s'arrête quand même", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2));
    await settle();
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(quotaExceeded);
    await complete(1);
    expect(tab.downloads.getSnapshot().paused).toBe("storage-full");
    await browser.clock.advance(60_000);
    expect(browser.server.requests).toHaveLength(2);
    vi.restoreAllMocks();
    await tab.downloads.resume();
    await settle();
    await complete(1, 2);
    expect(statuses(tab, 1, 2)).toEqual(["ready", "ready"]);
  });

  it("une transaction abandonnée ne laisse ni MP3 ni état « ready », et ne boucle pas", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    const failing = breakAudioWrites((store) => store.transaction.abort());
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["failed:unsaved"]);
    expect(await bytesOf(tab, 1)).toBeUndefined();
    expect((await tab.downloads.storage()).audioBytes).toBe(0);
    await browser.clock.advance(60_000);
    expect(browser.server.requests).toHaveLength(1);

    failing.current = false;
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["ready"]);
    expect(await bytesOf(tab, 1)).toBe(SIZE);
  });

  it("une transaction refusée au dernier moment compte comme un échec d'écriture", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    const remove = IDBObjectStore.prototype.delete;
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(function (this: IDBObjectStore, key) {
      const request = remove.call(this, key);
      request.addEventListener("success", () => this.transaction.abort());
      return request;
    });
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["failed:unsaved"]);
    expect(await bytesOf(tab, 1)).toBeUndefined();
    expect(browser.server.requests).toHaveLength(1);
  });

  it("stockage en panne : toute la file le dit, sans télécharger la suite pour rien", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2, 3, 4));
    await settle();
    breakAudioWrites(() => {
      throw new DOMException("panne", "UnknownError");
    });
    await complete(1, 2);
    expect(statuses(tab, 1, 2, 3, 4)).toEqual(Array(4).fill("failed:unsaved"));
    browser.page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(browser.server.keys).toEqual(["8/1", "8/2"]);
  });

  it("donne la taille réelle des MP3 et l'estimation du navigateur", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2));
    await settle();
    await complete(1, 2);
    expect(await tab.downloads.storage()).toEqual({ audioBytes: 2 * SIZE, availableBytes: 600, persistent: true });
    const bare = await browser.start({ storage: undefined });
    expect(await bare.downloads.storage()).toEqual({ audioBytes: 2 * SIZE, availableBytes: null, persistent: false });
  });

  it("demande la conservation à la première mise en file seulement, sans l'attendre", async () => {
    const persist = vi.fn(() => new Promise<boolean>(() => {}));
    const storage = { persist, persisted: () => Promise.resolve(false), estimate: () => Promise.resolve({}) };
    const tab = await browser.start({ storage });
    expect(persist).not.toHaveBeenCalled();
    await tab.downloads.enqueue(ruth(1));
    await tab.downloads.enqueue(ruth(2));
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it("ne lit jamais le contenu des MP3 pour connaître l'état", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    const read: string[] = [];
    for (const method of ["get", "getAll", "openCursor"] as const) {
      const original = IDBObjectStore.prototype[method] as (...args: unknown[]) => IDBRequest;
      vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (this: IDBObjectStore, ...args: unknown[]) {
        read.push(this.name);
        return original.apply(this, args) as never;
      });
    }
    const other = await browser.start();
    await other.downloads.storage();
    expect(read).toContain("files");
    expect(read).not.toContain("audio");
  });

  it("rouvre une connexion fermée par le navigateur", async () => {
    let connection: IDBDatabase | undefined;
    const open = browser.indexedDB.open.bind(browser.indexedDB);
    const opened = vi.spyOn(browser.indexedDB, "open").mockImplementation((name, version) => {
      const request = open(name, version);
      request.addEventListener("success", () => (connection = request.result));
      return request;
    });
    const tab = await browser.start();
    connection?.close();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    expect(statuses(tab, 1)).toEqual(["ready"]);
    expect(opened).toHaveBeenCalledTimes(2);
  });

  it("laisse un autre onglet mettre la base à jour", async () => {
    await browser.start();
    const version = await new Promise<number>((resolve) => {
      const request = browser.indexedDB.open("bible-audio", 2);
      request.onsuccess = () => {
        resolve(request.result.version);
        request.result.close();
      };
    });
    expect(version).toBe(2);
  });
});

describe("annulation et suppression", () => {
  it.each(["cancel", "remove"] as const)("%s en plein téléchargement : le chapitre ne réapparaît pas", async (action) => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2, 3));
    await settle();
    browser.server.chapter(1).send(50);
    await tab.downloads[action](ruth(1));
    expect(browser.server.chapter(1).signal.aborted).toBe(true);
    browser.server.chapter(1).complete(50);
    await settle();
    expect(statuses(tab, 1, 2, 3)).toEqual(["-", "downloading:0", "downloading:0"]);
    expect(await bytesOf(tab, 1)).toBeUndefined();
    tab.dispose();
    expect(statuses(await browser.start(), 1, 2, 3)).toEqual(["-", "downloading:0", "downloading:0"]);
  });

  // La commande part à chaque étape possible de la fin du téléchargement et de l'écriture.
  it.each(["cancel", "remove"] as const)("%s pendant l'écriture : le chapitre ne réapparaît pas", async (action) => {
    for (let turns = 0; turns < 25; turns += 1) {
      const attempt = new FakeBrowser();
      const tab = await attempt.start();
      await tab.downloads.enqueue(ruth(1));
      await settle();
      attempt.server.chapter(1).complete();
      for (let i = 0; i < turns; i += 1) await new Promise((resolve) => setImmediate(resolve));
      const wasReady = statuses(tab, 1)[0] === "ready";
      await tab.downloads[action](ruth(1));
      await settle();
      const kept = action === "cancel" && wasReady;
      expect(statuses(tab, 1), `après ${turns} tours`).toEqual([kept ? "ready" : "-"]);
      expect(await bytesOf(tab, 1)).toBe(kept ? SIZE : undefined);
      attempt.closeAll();
    }
  });

  it("cancel garde les chapitres prêts et oublie les échecs, remove supprime", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2));
    await settle();
    browser.server.chapter(2).respond(404);
    await complete(1);
    await tab.downloads.cancel(ruth(1, 2));
    expect(statuses(tab, 1, 2)).toEqual(["ready", "-"]);
    await tab.downloads.remove(ruth(1));
    expect(statuses(tab, 1)).toEqual(["-"]);
    expect(await bytesOf(tab, 1)).toBeUndefined();
  });
});

describe("pause voulue par l'utilisateur", () => {
  it("survit au redémarrage, au retour du réseau et à une suppression ; seul resume la lève", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2, 3));
    await settle();
    await tab.downloads.pause();
    expect(browser.server.requests.every(({ signal }) => signal.aborted)).toBe(true);
    expect(statuses(tab, 1, 2, 3)).toEqual(["queued", "queued", "queued"]);
    tab.dispose();

    const reopened = await browser.start();
    await browser.setOnline(false);
    expect(reopened.downloads.getSnapshot().paused).toBe("user");
    await browser.setOnline(true);
    await reopened.downloads.remove(ruth(3));
    await reopened.downloads.enqueue(ruth(4));
    await settle();
    expect(reopened.downloads.getSnapshot().paused).toBe("user");
    expect(browser.server.requests).toHaveLength(2);

    await reopened.downloads.resume();
    await settle();
    expect(reopened.downloads.getSnapshot().paused).toBeNull();
    expect(browser.server.keys.slice(2)).toEqual(["8/1", "8/2"]);
  });

  it("resume tente un essai même si l'appareil se dit hors ligne", async () => {
    browser.online = false;
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    expect(tab.downloads.getSnapshot().paused).toBe("offline");
    expect(browser.server.requests).toHaveLength(0);
    await tab.downloads.resume();
    await settle();
    browser.server.chapter(1).cut();
    await settle();
    expect(tab.downloads.getSnapshot().paused).toBe("offline");
    expect(browser.server.requests).toHaveLength(1);
  });
});

describe("redémarrage", () => {
  it("reprend la file dans l'ordre, chapitres en cours compris", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(4, 3, 2, 1));
    await settle();
    await complete(4);
    browser.server.chapter(3).send(50);
    await settle();
    tab.dispose();

    const before = browser.server.requests.length;
    const reopened = await browser.start();
    expect(browser.server.keys.slice(before)).toEqual(["8/3", "8/2"]);
    expect(statuses(reopened, 1, 2, 3, 4)).toEqual(["queued", "downloading:0", "downloading:0", "ready"]);
  });

  it("signale un MP3 effacé par le navigateur et permet de le reprendre", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1, 2));
    await settle();
    await complete(1, 2);
    tab.dispose();
    await deleteAudio("8/1");

    const reopened = await browser.start();
    expect(statuses(reopened, 1, 2)).toEqual(["failed:missing", "ready"]);
    expect((await reopened.downloads.storage()).audioBytes).toBe(SIZE);
    await reopened.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    expect(statuses(reopened, 1)).toEqual(["ready"]);
  });

  it("signale aussi un MP3 trouvé absent au moment de la lecture", async () => {
    const tab = await browser.start();
    await tab.downloads.enqueue(ruth(1));
    await settle();
    await complete(1);
    await deleteAudio("8/1");
    expect(await bytesOf(tab, 1)).toBeUndefined();
    await settle();
    expect(statuses(tab, 1)).toEqual(["failed:missing"]);
  });
});

describe("plusieurs onglets", () => {
  it("un seul télécharge, l'autre voit tout et peut commander", async () => {
    const first = await browser.start();
    const second = await browser.start();
    await second.downloads.enqueue(ruth(1, 2, 3));
    await settle();
    expect(browser.server.keys).toEqual(["8/1", "8/2"]);
    browser.server.chapter(1).send(40);
    await browser.clock.advance(250);
    expect(statuses(second, 1, 2, 3)).toEqual(["downloading:40", "downloading:0", "queued"]);

    await second.downloads.remove(ruth(1));
    await settle();
    expect(browser.server.chapter(1).signal.aborted).toBe(true);
    await complete(2);
    for (const tab of [first, second]) expect(statuses(tab, 1, 2, 3)).toEqual(["-", "ready", "downloading:0"]);

    await second.downloads.pause();
    await settle();
    expect(browser.server.chapter(3).signal.aborted).toBe(true);
    expect(first.downloads.getSnapshot().paused).toBe("user");
  });

  it("l'autre prend le relais quand le premier se ferme", async () => {
    const first = await browser.start();
    const second = await browser.start();
    await first.downloads.enqueue(ruth(1, 2));
    await settle();
    first.dispose();
    await settle();
    expect(browser.server.keys).toEqual(["8/1", "8/2", "8/1", "8/2"]);
    await complete(1, 2);
    expect(statuses(second, 1, 2)).toEqual(["ready", "ready"]);
  });

  it("sans verrou ni canal, les deux terminent sans se gêner", async () => {
    const bare = { locks: undefined, openChannel: () => undefined };
    const first = await browser.start(bare);
    await first.downloads.enqueue(ruth(1));
    const second = await browser.start(bare);
    for (const request of browser.server.requests) request.complete();
    await settle();
    expect(statuses(first, 1)).toEqual(["ready"]);
    expect(statuses(second, 1)).toEqual(["ready"]);
    expect(await bytesOf(second, 1)).toBe(SIZE);
  });
});
