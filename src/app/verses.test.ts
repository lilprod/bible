import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalog } from "../data";
import { fitText, wrap } from "./verseCard";
import { passageLabel, passageText, pickVerse, type Verses } from "./verses";

const read = (book: number) => JSON.parse(readFileSync(`public/texte/${book}.json`, "utf8")) as Verses[];

describe("texte livré", () => {
  it("contient tous les chapitres du catalogue, sans verset vide ni reste de page", () => {
    for (const book of catalog.books) {
      const chapters = read(book.id);
      expect(chapters.length, book.name).toBe(book.sizes.length);
      for (const [index, verses] of chapters.entries()) {
        expect(verses.length, `${book.name} ${index + 1}`).toBeGreaterThan(1);
        for (const [, text] of verses) expect(text, `${book.name} ${index + 1}`).toMatch(/^(?!.*([<>{}&_=|�]| {2}))\S.*\S$/u);
      }
    }
  });

  it("met les bons mots au bon endroit", () => {
    expect(read(1)[0]?.[0]?.[1]).toBe("Au commencement, Dieu créa les cieux et la terre.");
    expect(read(19)[22]?.[0]?.[1]).toContain("L’Éternel est mon berger");
    expect(read(43)[10]?.[34]).toEqual([35, "Jésus pleura."]);
    expect(read(43)[2]?.[15]?.[1]).toMatch(/^Car Dieu a tant aimé le monde/);
  });
});

describe("choix des versets", () => {
  it("agrandit, réduit et recommence", () => {
    expect(pickVerse(null, 5)).toEqual({ from: 5, to: 5 });
    expect(pickVerse({ from: 5, to: 5 }, 6)).toEqual({ from: 5, to: 6 });
    expect(pickVerse({ from: 5, to: 6 }, 4)).toEqual({ from: 4, to: 6 });
    expect(pickVerse({ from: 4, to: 6 }, 4)).toEqual({ from: 5, to: 6 });
    expect(pickVerse({ from: 4, to: 6 }, 6)).toEqual({ from: 4, to: 5 });
    expect(pickVerse({ from: 4, to: 6 }, 5)).toEqual({ from: 5, to: 5 });
    expect(pickVerse({ from: 4, to: 6 }, 12)).toEqual({ from: 12, to: 12 });
    expect(pickVerse({ from: 5, to: 5 }, 5)).toBeNull();
  });

  it("garde les numéros de la Segond, qui diffèrent parfois de l'enregistrement", () => {
    const psalm = read(19)[50] ?? [];
    const pure = psalm.findIndex(([, text]) => text.includes("cœur pur"));
    expect(passageLabel({ book: 19, chapter: 51 }, psalm, { from: pure, to: pure })).toBe("Psaumes 51:12");
    const job = read(18)[37] ?? [];
    expect(passageLabel({ book: 18, chapter: 38 }, job, { from: 37, to: 38 })).toBe("Job 38:38-39:1");
  });

  it("nomme et assemble le passage", () => {
    const ruth = read(8)[0] ?? [];
    expect(passageLabel({ book: 8, chapter: 1 }, ruth, { from: 15, to: 15 })).toBe("Ruth 1:16");
    expect(passageLabel({ book: 8, chapter: 1 }, ruth, { from: 15, to: 16 })).toBe("Ruth 1:16-17");
    expect(passageText([[1, "Un."], [2, "Deux."], [3, "Trois."]], { from: 1, to: 2 })).toBe("Deux. Trois.");
  });
});

describe("carte", () => {
  it("coupe aux espaces ordinaires, sans perdre de mot", () => {
    const lines = wrap("où tu iras\u00a0! j’irai", 12, (line) => line.length);
    expect(lines).toEqual(["où tu iras\u00a0!", "j’irai"]);
  });

  it("réduit les lettres, puis allonge l’image plutôt que de couper", () => {
    const measure = (line: string, size: number) => line.length * size * 0.5;
    const text = (words: number) => Array.from({ length: words }, () => "parole").join(" ");
    const short = fitText(text(3), 900, 500, measure);
    const long = fitText(text(400), 900, 500, measure);
    expect(short.size).toBe(76);
    expect(long.size).toBe(38);
    expect(long.height).toBeGreaterThan(500);
    expect(long.lines.join(" ")).toBe(text(400));
  });
});
