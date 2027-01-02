import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { aboutBook, catalog, storyAt } from "../data";
import { formatBytes, formatDuration } from "../ui/format";

const html = readFileSync("presentation/index.html", "utf8").replaceAll("&nbsp;", "\u00a0");
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** Le texte de la page est écrit à la main : il doit suivre le catalogue. */
describe("page de présentation", () => {
  it("donne la place et la durée du catalogue", () => {
    for (const id of [8, 43, 19]) {
      const book = catalog.book(id);
      if (!book) throw new Error(`livre ${id}`);
      const cells = `<td>${formatBytes(sum(book.sizes))}</td><td>${formatDuration(sum(book.durations))}</td>`;
      expect(html).toContain(`<tr data-livre="${id}"><th scope="row">${book.name}</th>${cells}</tr>`);
    }
    const hours = Math.round(sum(catalog.books.flatMap((book) => book.durations)) / 3600);
    expect(html).toContain(`<td>${formatBytes(catalog.totalBytes)}</td><td>${hours}\u00a0h</td>`);
    expect(html).toContain(aboutBook(1));
  });

  it("nomme les récits comme l'application, avec le bon livre", () => {
    const links = [...html.matchAll(/href="\/#livre\/(\d+)">.*?<span>(.*?)<\/span> <small>(.*?) (\d+)<\/small>/g)];
    expect(links).toHaveLength(6);
    for (const [, id, title, name, chapter] of links) {
      expect(storyAt({ book: Number(id), chapter: Number(chapter) })?.title).toBe(title);
      expect(catalog.book(Number(id))?.name).toBe(name);
    }
  });

  it("a un menu dont chaque lien mène à une partie de la page", () => {
    const targets = [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
    expect(targets).toEqual(["contenu", "recits", "installer", "savoir", "auteur"]);
    for (const id of targets) expect(html).toContain(`id="${id}"`);
  });

  it("ne cite que des images présentes", () => {
    const paths = [...html.matchAll(/(?:src|srcset|href|content)="(?:https:\/\/[^"/]+)?(\/[^"#]+\.(?:webp|svg|png|jpg))"/g)].map((match) => match[1]);
    expect(paths.length).toBeGreaterThan(12);
    expect(paths.filter((path) => !existsSync(`public${path}`))).toEqual([]);
  });
});
