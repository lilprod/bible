import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { passageLabel, passageText, type Verses } from "../app/verses";
import { catalog } from "./catalog";
import passagesJson from "./passages.json";
import { DAILY_VERSES, passagesOf, verseOfDay } from "./passages";
import { THEMES } from "./themes";

const all = THEMES.flatMap(passagesOf);

describe("versets choisis", () => {
  it("reprend mot pour mot le texte des chapitres, avec les mêmes numéros", () => {
    for (const { key, ref, range, numbers, text } of all) {
      const book = JSON.parse(readFileSync(`public/texte/${ref.book}.json`, "utf8")) as Verses[];
      const verses = book[ref.chapter - 1] ?? [];
      expect(text, key).toBe(passageText(verses, range));
      expect(`${catalog.label(ref)}:${numbers}`).toBe(passageLabel(ref, verses, range));
    }
  });

  it("donne huit versets à chaque thème, sans doublon ni texte inutile", () => {
    for (const theme of THEMES) expect(theme.passages, theme.name).toHaveLength(8);
    expect(new Set(all.map(({ key }) => key)).size).toBe(all.length);
    expect(Object.keys(passagesJson)).toHaveLength(all.length);
  });

  it("garde le verset toute la journée, et les montre tous avant de recommencer", () => {
    const days = DAILY_VERSES.map((_, day) => verseOfDay(new Date(2027, 0, 1 + day, 12)));
    expect(new Set(days).size).toBe(DAILY_VERSES.length);
    expect(verseOfDay(new Date(2027, 5, 3, 0, 5))).toBe(verseOfDay(new Date(2027, 5, 3, 23, 55)));
  });
});
