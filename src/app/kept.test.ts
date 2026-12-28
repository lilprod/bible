import { beforeEach, describe, expect, it, vi } from "vitest";

const data = new Map<string, string>();
let full = false;
vi.stubGlobal("localStorage", {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (full) throw new DOMException("plein", "QuotaExceededError");
    data.set(key, value);
  },
});

const load = async () => {
  vi.resetModules();
  return import("./kept");
};

beforeEach(() => {
  data.clear();
  full = false;
});

describe("livres favoris", () => {
  it("ajoute, retire et retrouve après rechargement", async () => {
    const kept = await load();
    kept.toggleFavoriteBook(43);
    kept.toggleFavoriteBook(8);
    kept.toggleFavoriteBook(43);
    expect(kept.favoriteBooks.get()).toEqual([8]);
    expect((await load()).favoriteBooks.get()).toEqual([8]);
  });

  it("ignore les entrées invalides et les doublons", async () => {
    const { parseBooks } = await load();
    expect(parseBooks([1, 1, 67, "2", null, 66])).toEqual([1, 66]);
    expect(parseBooks({})).toEqual([]);
  });

  it("n'écrase pas l'ajout d'un autre onglet", async () => {
    const kept = await load();
    kept.toggleFavoriteBook(1);
    data.set("bible-audio-livres-favoris", "[1,19]");
    kept.toggleFavoriteBook(40);
    expect(kept.favoriteBooks.get()).toEqual([1, 19, 40]);
  });

  it("marche pour la session quand le stockage est plein", async () => {
    const kept = await load();
    full = true;
    kept.toggleFavoriteBook(1);
    const { notice } = await import("./notice");
    expect(notice.get()?.title).toMatch(/refuse d’enregistrer/);
    expect(kept.favoriteBooks.isSaved()).toBe(false);
    kept.toggleFavoriteBook(2);
    expect(kept.favoriteBooks.get()).toEqual([1, 2]);
  });
});

describe("marque-pages", () => {
  it("garde l'instant, la note et l'ordre", async () => {
    const kept = await load();
    const first = kept.addBookmark({ book: 43, chapter: 3 }, 84.9);
    const second = kept.addBookmark({ book: 43, chapter: 3 }, 100);
    kept.noteBookmark(first.id, "  Car Dieu a tant aimé  ");
    const again = (await load()).bookmarks.get();
    expect(again.map(({ id, seconds, note }) => [id, seconds, note])).toEqual([
      [second.id, 100, ""],
      [first.id, 84, "Car Dieu a tant aimé"],
    ]);
    kept.removeBookmark(second.id);
    expect(kept.bookmarks.get()).toHaveLength(1);
  });

  it("ignore les entrées invalides", async () => {
    const { parseBookmarks } = await load();
    const ok = { id: "a", ref: { book: 1, chapter: 1 }, seconds: 5, note: "x" };
    const bad = [null, 3, { ...ok, id: "b", ref: null }, { ...ok, id: "c", ref: { book: 1, chapter: 99 } }, { ...ok, id: "d", seconds: -1 }, { ...ok, id: "e", seconds: 99999 }, ok];
    expect(parseBookmarks([ok, ...bad])).toEqual([ok]);
  });
});
