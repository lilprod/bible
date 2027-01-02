import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ABOUT_COUNT } from "./about";
import { catalog } from "./catalog";
import { bookCover, chapterCover, coverUrl, type Cover } from "./covers";
import { CALM, chapterOfDay, DAILY_COUNT, SECTIONS, STORIES } from "./stories";

/** Contraste du texte blanc sur une couleur. */
function onWhite(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

const complete = (cover: Cover) => (["s", "m", "l"] as const).every((size) => existsSync(`public${coverUrl(cover.key, size)}`));

describe("images", () => {
  it("donne à chaque livre et à chaque récit une image, en trois tailles", () => {
    for (const { id } of catalog.books) expect(complete(bookCover(id)), `livre ${id}`).toBe(true);
    for (const { ref } of catalog.books.flatMap((book) => catalog.chaptersOf(book.id).map((ref) => ({ ref })))) {
      expect(complete(chapterCover(ref))).toBe(true);
    }
  });

  it("montre l’image du chapitre, sinon celle du livre", () => {
    expect(chapterCover({ book: 43, chapter: 13 }).key).toBe("43-13");
    expect(chapterCover({ book: 1, chapter: 22 }).key).toBe("58");
    expect(chapterCover({ book: 43, chapter: 2 }).key).toBe("43");
  });

  it("garde le texte blanc lisible sur chaque teinte", () => {
    const colors = [
      ...catalog.books.flatMap((book) => catalog.chaptersOf(book.id).map((ref) => chapterCover(ref).tint)),
      ...SECTIONS.map((section) => section.color),
    ];
    for (const color of new Set(colors)) expect(onWhite(color), color).toBeGreaterThanOrEqual(7);
  });
});

describe("propositions", () => {
  it("ne cite que des chapitres qui existent", () => {
    for (const ref of [...STORIES.map((story) => story.ref), ...CALM]) expect(catalog.isValid(ref)).toBe(true);
  });

  it("change de chapitre chaque jour et les propose tous", () => {
    const days = Array.from({ length: DAILY_COUNT }, (_, day) => chapterOfDay(new Date(2026, 0, 1 + day)));
    expect(new Set(days).size).toBe(DAILY_COUNT);
    for (const ref of days) expect(catalog.isValid(ref)).toBe(true);
    expect(chapterOfDay(new Date(2026, 5, 3, 1))).toBe(chapterOfDay(new Date(2026, 5, 3, 23)));
  });

  it("présente les 66 livres et les 8 groupes", () => {
    expect(ABOUT_COUNT).toBe(66);
    expect(SECTIONS).toHaveLength(8);
  });
});
