import { describe, expect, it } from "vitest";
import type { Book, ChapterDownload, ChapterKey } from "../types";
import { formatBytes, formatRemaining, formatTime, plural, speakTime } from "./format";
import { summarizeBook } from "./offline";

const plain = (text: string | null) => text?.replace(/\u00a0/g, " ");

describe("textes affichés", () => {
  it("écrit les tailles à la française", () => {
    expect(plain(formatBytes(377_472))).toBe("377 Ko");
    expect(plain(formatBytes(999_800))).toBe("1 Mo");
    expect(plain(formatBytes(19_800_000))).toBe("19,8 Mo");
    expect(plain(formatBytes(1_519_953_026))).toBe("1,52 Go");
  });
  it("écrit les durées", () => {
    expect(formatTime(null)).toBe("–:––");
    expect(formatTime(247.9)).toBe("4:07");
    expect(formatTime(3723)).toBe("1:02:03");
    expect(plain(speakTime(61))).toBe("1 minute 1 seconde");
    expect(plain(formatRemaining(60, 240, 1.5))).toBe("Il reste 2 min");
    expect(formatRemaining(0, null)).toBeNull();
  });
  it("accorde le pluriel", () => {
    expect(plain(plural(1, "chapitre"))).toBe("1 chapitre");
    expect(plain(plural(1189, "chapitre"))).toBe("1 189 chapitres");
  });
});

describe("résumé d'un livre", () => {
  const book: Book = { id: 8, name: "Ruth", testament: "ancien", section: "Livres historiques", sizes: [10, 20, 30], durations: [1, 2, 3] };
  const of = (...states: ChapterDownload[]) =>
    summarizeBook(book, new Map(states.map((s, i) => [`8/${i + 1}` as ChapterKey, s])));
  const ready = { status: "ready" } as const;

  it("couvre chaque état", () => {
    expect(of().status).toBe("online");
    expect(of(ready).status).toBe("partial");
    expect(of(ready, ready, ready).status).toBe("ready");
    expect(of(ready, { status: "queued" }).status).toBe("queued");
    expect(of(ready, { status: "failed", reason: "server" })).toMatchObject({ status: "failed", failure: "server" });
  });
  it("compte les octets du chapitre en cours", () => {
    expect(of(ready, { status: "downloading", receivedBytes: 5 }, { status: "queued" })).toMatchObject({
      status: "downloading",
      receivedBytes: 15,
      totalBytes: 60,
      readyChapters: 1,
    });
  });
});
