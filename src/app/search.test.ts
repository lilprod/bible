import { describe, expect, it } from "vitest";
import { catalog, STORIES, THEMES } from "../data";
import { searchBooks, searchStories, searchThemes } from "./search";

const books = (query: string) => searchBooks(catalog.books, query)?.books.map((book) => book.name);
const chapters = (query: string) => searchBooks(catalog.books, query)?.chapters.map((ref) => catalog.label(ref));

describe("recherche d'un livre", () => {
  it("ne cherche rien sans texte", () => {
    expect(searchBooks(catalog.books, "  ")).toBeNull();
  });
  it("ignore accents, majuscules et ponctuation", () => {
    expect(books("GENESE")).toEqual(["Genèse"]);
    expect(books("éphé")).toEqual(["Ephésiens"]);
    expect(books("esaie")).toEqual(["Esaïe"]);
  });
  it("trouve les lettres numérotées avec ou sans leur numéro", () => {
    expect(books("corinthiens")).toEqual(["1 Corinthiens", "2 Corinthiens"]);
    expect(books("2 cor")).toEqual(["2 Corinthiens"]);
    expect(books("1jean")).toEqual(["1 Jean"]);
    expect(books("jean")).toEqual(["Jean", "1 Jean", "2 Jean", "3 Jean"]);
  });
  it("comprend un livre suivi d'un chapitre, seulement s'il existe", () => {
    expect(chapters("jean 3")).toEqual(["Jean 3", "1 Jean 3"]);
    expect(chapters("Jean3")).toEqual(["Jean 3", "1 Jean 3"]);
    expect(chapters("psaume 119")).toEqual(["Psaumes 119"]);
    expect(chapters("1 jean 2")).toEqual(["1 Jean 2"]);
    expect(chapters("ruth 9")).toEqual([]);
    expect(books("ruth 9")).toEqual(["Ruth"]);
    expect(chapters("ruth 0")).toEqual([]);
  });
  it("accepte les noms complets courants", () => {
    expect(books("Cantique des cantiques")).toEqual(["Cantique"]);
    expect(books("Actes des Apôtres")).toEqual(["Actes"]);
  });
  it("ne renvoie rien pour un mot inconnu", () => {
    expect(books("xyz")).toEqual([]);
  });
});

describe("recherche d'un récit", () => {
  const stories = (query: string) => searchStories(STORIES, query).map((story) => story.title);
  it("trouve un personnage ou un mot du titre, sans accent", () => {
    expect(stories("noe")).toEqual(["Noé et le déluge"]);
    expect(stories("samaritain")).toEqual(["La Samaritaine au puits", "Le bon Samaritain"]);
  });
  it("attend deux lettres et ne cherche pas au milieu des mots", () => {
    expect(stories("n")).toEqual([]);
    expect(stories("maritain")).toEqual([]);
  });
});

describe("thèmes de versets", () => {
  const names = (query: string) => searchThemes(THEMES, query).map(({ name }) => name);
  it("les trouve sans accent, dès deux lettres", () => {
    expect(names("inquietude")).toEqual(["Inquiétude"]);
    expect(names("pa")).toEqual(["Paix", "Pardon"]);
    expect(names("p")).toEqual([]);
  });
});
