import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import type { ChapterRef } from "../types/catalog";

/** Nombre de chapitres par livre, de la Genèse à l'Apocalypse (legacy/books.js). */
const EXPECTED_CHAPTERS = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9,
  1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1,
  22,
];

function ref(book: number, chapter: number): ChapterRef {
  return { book, chapter };
}

describe("catalog : structure", () => {
  it("contient 66 livres dans l'ordre", () => {
    expect(catalog.books).toHaveLength(66);
    catalog.books.forEach((book, index) => {
      expect(book.id).toBe(index + 1);
    });
  });

  it("compte 1189 chapitres, avec le bon nombre par livre", () => {
    expect(catalog.totalChapters).toBe(1189);
    expect(catalog.books.map((book) => book.sizes.length)).toEqual(EXPECTED_CHAPTERS);
  });

  it("attribue le testament ancien aux livres 1 à 39 et nouveau aux livres 40 à 66", () => {
    for (const book of catalog.books) {
      expect(book.testament).toBe(book.id <= 39 ? "ancien" : "nouveau");
    }
  });

  it("ne donne que des tailles entières strictement positives", () => {
    for (const book of catalog.books) {
      for (const size of book.sizes) {
        expect(Number.isInteger(size)).toBe(true);
        expect(size).toBeGreaterThan(0);
      }
    }
  });

  it("calcule totalBytes comme la somme de toutes les tailles", () => {
    const sum = catalog.books.reduce((total, book) => total + book.sizes.reduce((a, b) => a + b, 0), 0);
    expect(catalog.totalBytes).toBe(sum);
  });

  it("connaît les noms et sections de référence", () => {
    expect(catalog.book(1)).toMatchObject({ name: "Genèse", section: "Pentateuque" });
    expect(catalog.book(43)).toMatchObject({ name: "Jean", section: "Évangiles et Actes" });
    expect(catalog.book(66)).toMatchObject({ name: "Apocalypse", section: "Apocalypse" });
  });

  it("renvoie undefined pour un livre inexistant", () => {
    expect(catalog.book(0)).toBeUndefined();
    expect(catalog.book(67)).toBeUndefined();
  });
});

describe("catalog : navigation", () => {
  it("chaptersOf liste les chapitres d'un livre, et rien pour un livre inexistant", () => {
    expect(catalog.chaptersOf(1)).toHaveLength(50);
    expect(catalog.chaptersOf(1)[0]).toEqual(ref(1, 1));
    expect(catalog.chaptersOf(0)).toEqual([]);
  });

  it("isValid accepte les bornes et refuse le reste", () => {
    expect(catalog.isValid(ref(1, 1))).toBe(true);
    expect(catalog.isValid(ref(1, 50))).toBe(true);
    expect(catalog.isValid(ref(1, 51))).toBe(false);
    expect(catalog.isValid(ref(0, 1))).toBe(false);
  });

  it("next et previous ne sortent pas des bornes de la Bible", () => {
    expect(catalog.previous(ref(1, 1))).toBeUndefined();
    expect(catalog.next(ref(66, 22))).toBeUndefined();
  });

  it("next passe d'un livre à l'autre : Malachi 4 vers Matthieu 1", () => {
    expect(catalog.next(ref(39, 4))).toEqual(ref(40, 1));
    expect(catalog.previous(ref(40, 1))).toEqual(ref(39, 4));
  });

  it("next et previous avancent dans un livre", () => {
    expect(catalog.next(ref(43, 3))).toEqual(ref(43, 4));
    expect(catalog.previous(ref(43, 3))).toEqual(ref(43, 2));
  });

  it("next et previous renvoient undefined pour un chapitre invalide", () => {
    expect(catalog.next(ref(1, 51))).toBeUndefined();
    expect(catalog.previous(ref(99, 1))).toBeUndefined();
  });
});

describe("catalog : taille et libellé", () => {
  it("sizeOf renvoie la taille du chapitre demandé", () => {
    expect(catalog.sizeOf(ref(1, 1))).toBe(catalog.book(1)?.sizes[0]);
    expect(catalog.sizeOf(ref(43, 3))).toBe(catalog.book(43)?.sizes[2]);
  });

  it("durationOf donne la durée réelle, pour tous les chapitres", () => {
    expect(catalog.durationOf(ref(1, 1))).toBe(349);
    expect(() => catalog.durationOf(ref(1, 51))).toThrow(RangeError);
    for (const book of catalog.books) {
      expect(book.durations).toHaveLength(book.sizes.length);
      expect(book.durations.every((seconds) => Number.isInteger(seconds) && seconds > 0)).toBe(true);
    }
  });

  it("sizeOf lève une RangeError pour un chapitre inexistant", () => {
    expect(() => catalog.sizeOf(ref(1, 51))).toThrow(RangeError);
    expect(() => catalog.sizeOf(ref(0, 1))).toThrow(RangeError);
  });

  it("label donne « Livre chapitre »", () => {
    expect(catalog.label(ref(43, 3))).toBe("Jean 3");
    expect(catalog.label(ref(62, 1))).toBe("1 Jean 1");
  });

  it("label lève une RangeError pour un chapitre inexistant", () => {
    expect(() => catalog.label(ref(1, 51))).toThrow(RangeError);
    expect(() => catalog.label(ref(67, 1))).toThrow(RangeError);
  });

  it("toKey produit la forme « livre/chapitre »", () => {
    expect(catalog.toKey(ref(43, 3))).toBe("43/3");
  });
});

describe("catalog : parseKey", () => {
  it("accepte les formes valides", () => {
    expect(catalog.parseKey("43/3")).toEqual(ref(43, 3));
    expect(catalog.parseKey("1/1")).toEqual(ref(1, 1));
    expect(catalog.parseKey("66/22")).toEqual(ref(66, 22));
  });

  it.each(["99/1", "1/51", "0/1", "01/1", "1/1.5", " ", "", "1/0", "1 /1", "+1/1", "-1/1", "1/", "/1", "1-1", "a/1"])(
    "refuse « %s »",
    (text) => {
      expect(catalog.parseKey(text)).toBeUndefined();
    },
  );

  it("toKey et parseKey sont inverses", () => {
    const original = ref(40, 12);
    expect(catalog.parseKey(catalog.toKey(original))).toEqual(original);
  });
});
