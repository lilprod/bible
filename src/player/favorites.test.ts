import { describe, expect, it, vi } from "vitest";
import { ref, FakeStorage } from "./fakes";
import { createFavorites, FAVORITES_KEY } from "./favorites";

function setup(text?: string, storage = new FakeStorage()) {
  if (text !== undefined) storage.values.set(FAVORITES_KEY, text);
  const window = new EventTarget();
  return { storage, window, favorites: createFavorites({ storage, window }) };
}

const otherTab = (window: EventTarget, key: string | null) =>
  window.dispatchEvent(Object.assign(new Event("storage"), { key }));

describe("favoris", () => {
  it("ajoute, retire et persiste", () => {
    const { favorites, storage } = setup();
    const listener = vi.fn();
    favorites.subscribe(listener);
    const empty = favorites.getSnapshot();
    favorites.toggle(ref(43, 3));
    expect([...favorites.getSnapshot()]).toEqual(["43/3"]);
    expect(favorites.getSnapshot()).not.toBe(empty);
    expect([...setup(undefined, storage).favorites.getSnapshot()]).toEqual(["43/3"]);
    favorites.toggle(ref(43, 3));
    expect(favorites.getSnapshot().size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("ignore les entrées invalides", () => {
    const { favorites } = setup('["43/3", "99/1", "43/03", 5, null, "x"]');
    expect([...favorites.getSnapshot()]).toEqual(["43/3"]);
    favorites.toggle(ref(99, 1));
    expect(favorites.getSnapshot().size).toBe(1);
  });

  it.each(["{", "{}", "null"])("survit à %s", (text) => {
    expect(setup(text).favorites.getSnapshot().size).toBe(0);
  });

  it("suit les autres onglets, sans notifier pour rien", () => {
    const { favorites, storage, window } = setup('["1/1"]');
    const listener = vi.fn();
    favorites.subscribe(listener);
    const before = favorites.getSnapshot();
    otherTab(window, FAVORITES_KEY);
    otherTab(window, "autre");
    expect(favorites.getSnapshot()).toBe(before);
    storage.values.set(FAVORITES_KEY, '["1/1","2/2"]');
    otherTab(window, FAVORITES_KEY);
    expect(favorites.getSnapshot().size).toBe(2);
    storage.values.clear();
    otherTab(window, null);
    expect(favorites.getSnapshot().size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("marche en mémoire si le stockage est indisponible ou plein", () => {
    const storage = new FakeStorage();
    storage.broken = true;
    const { favorites } = setup(undefined, storage);
    favorites.toggle(ref(1, 1));
    favorites.toggle(ref(1, 2));
    expect(favorites.getSnapshot().size).toBe(2);

    const full = new FakeStorage();
    full.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const other = setup(undefined, full).favorites;
    other.toggle(ref(1, 1));
    other.toggle(ref(1, 2));
    expect(other.getSnapshot().size).toBe(2);
  });
});
