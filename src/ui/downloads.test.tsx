import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { catalog } from "../data";
import type { Book } from "../types";
import { DownloadButton, DownloadRow } from "./Downloads";
import { FAILURE_TEXT } from "./format";
import type { BookOffline } from "./offline";

const [book] = catalog.books as [Book];
const offline = (patch: Partial<BookOffline>): BookOffline => ({
  status: "online",
  failure: null,
  readyChapters: 0,
  totalChapters: 4,
  receivedBytes: 0,
  totalBytes: 1000,
  ...patch,
});
const nothing = () => {};
const actions = { onDownload: nothing, onCancel: nothing, onRetry: nothing, onRemove: nothing, onResume: nothing, onOpen: nothing };
const failed = (readyChapters: number) => offline({ status: "failed", failure: "server", readyChapters });
const REMOVE = `Supprimer ${book.name} de cet appareil`;

describe("MP3 effacés par le navigateur", () => {
  it("dit ce qui s'est passé et quoi faire", () => {
    expect(FAILURE_TEXT.missing).toBe(
      "Le navigateur a effacé des chapitres de ce livre. Touchez Réessayer pour les télécharger à nouveau.",
    );
  });
});

describe("livre en échec", () => {
  it.each([
    ["écran du livre", DownloadButton],
    ["liste", DownloadRow],
  ])("propose de supprimer les chapitres enregistrés (%s)", (_, Component) => {
    const html = (ready: number) =>
      renderToStaticMarkup(<Component book={book} offline={failed(ready)} paused={null} online {...actions} />);
    expect(html(2)).toContain(REMOVE);
    expect(html(2)).toContain("Réessayer");
    expect(html(0)).not.toContain(REMOVE);
  });
});

describe("pause voulue, sur l'écran du livre", () => {
  const html = (paused: "user" | "offline" | null) =>
    renderToStaticMarkup(
      <DownloadButton book={book} offline={offline({ status: "queued" })} paused={paused} online {...actions} />,
    );

  it("propose de reprendre", () => {
    expect(html("user")).toContain("Reprendre");
    expect(html("offline")).not.toContain("Reprendre");
    expect(html(null)).not.toContain("Reprendre");
  });
});

describe("alignement de « Supprimer »", () => {
  // Contrôle de la feuille de style ; la mesure à 390 px est faite dans e2e/.
  it("compense la marge intérieure sans toucher à la hauteur tactile", () => {
    const css = readFileSync(new URL("./Downloads.module.css", import.meta.url), "utf8");
    const rule = /\.line > button \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("margin-inline: calc(-1 * var(--s3))");
    expect(rule).not.toMatch(/height/);
  });
});
