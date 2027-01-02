import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Verses } from "./verses";

const data = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) });

const load = async () => {
  vi.resetModules();
  return import("./highlights");
};
const ruth = { book: 8, chapter: 1 };
const verses: Verses = [[1, "Un."], [2, "Deux."], [3, "Trois."], [4, "Quatre."], [5, "Cinq."]];

beforeEach(() => data.clear());

describe("versets surlignés", () => {
  it("réunit ceux qui se suivent, le plus récent d'abord, et les garde", async () => {
    const app = await load();
    app.highlight(ruth, verses, { from: 0, to: 0 }, true);
    app.highlight(ruth, verses, { from: 3, to: 3 }, true);
    app.highlight(ruth, verses, { from: 1, to: 1 }, true);
    const again = await load();
    expect(again.highlightedPassages(again.highlights.get())).toMatchObject([
      { label: "Ruth 1:1-2", text: "Un. Deux.", range: { from: 0, to: 1 } },
      { label: "Ruth 1:4", text: "Quatre.", range: { from: 3, to: 3 } },
    ]);
  });

  it("ne double rien, et retirer un verset coupe le passage", async () => {
    const app = await load();
    app.highlight(ruth, verses, { from: 0, to: 2 }, true);
    app.highlight(ruth, verses, { from: 1, to: 3 }, true);
    expect(app.highlights.get()).toHaveLength(4);
    app.highlight({ book: 8, chapter: 2 }, verses, { from: 1, to: 1 }, false);
    app.highlight(ruth, verses, { from: 1, to: 1 }, false);
    expect([...app.highlightedIn(app.highlights.get(), ruth)].sort()).toEqual([0, 2, 3]);
    expect(app.highlightedPassages(app.highlights.get()).map(({ label }) => label).sort()).toEqual(["Ruth 1:1", "Ruth 1:3-4"]);
  });

  it("garde le numéro de la Segond, et ignore les entrées invalides", async () => {
    const { parseHighlights, highlightedPassages } = await load();
    const ok = { ref: { book: 3, chapter: 6 }, place: 0, verse: ["5:20", "L’Éternel parla à Moïse, et dit"] };
    const bad = [null, 3, {}, ok, { ...ok, place: -1 }, { ...ok, place: 1.5 }, { ...ok, place: 2, verse: ["x", "a"] }, { ...ok, place: 3, verse: [4, ""] }, { ...ok, ref: { book: 8, chapter: 9 } }];
    expect(parseHighlights([ok, ...bad])).toEqual([ok]);
    expect(parseHighlights("x")).toEqual([]);
    expect(highlightedPassages(parseHighlights([ok]))[0]?.label).toBe("Lévitique 5:20");
  });
});

describe("réglages de lecture", () => {
  it("garde les choix valides et remplace les autres", async () => {
    const { parseReading } = await import("./reading");
    expect(parseReading({ size: "grand", tone: "clair" })).toEqual({ size: "grand", tone: "clair" });
    for (const value of [null, 3, [], { size: "99px", tone: "rouge" }]) expect(parseReading(value)).toEqual({ size: "moyen", tone: "livre" });
  });
});
