import { catalog } from "../data";
import type { Book, BookId, ChapterDownload, ChapterKey, ChapterRef, PlayerSnapshot } from "../types";
import { summarizeBook, type BookOffline } from "../ui/offline";

type Downloads = ReadonlyMap<ChapterKey, ChapterDownload>;

function sameDownload(a: ChapterDownload | undefined, b: ChapterDownload): boolean {
  if (a === undefined || a.status !== b.status) return false;
  if (a.status === "downloading") return b.status === "downloading" && a.receivedBytes === b.receivedBytes;
  if (a.status === "failed") return b.status === "failed" && a.reason === b.reason;
  return true;
}

/**
 * Copie des états où l'avancement d'un chapitre est arrondi à `steps` paliers (0 : ignoré).
 * Rend `previous` si rien de visible n'a changé : les grandes listes ne se redessinent pas
 * quatre fois par seconde.
 */
export function coarseDownloads(downloads: Downloads, steps: number, previous?: Downloads): Downloads {
  const next = new Map<ChapterKey, ChapterDownload>();
  let changed = previous === undefined || previous.size !== downloads.size;
  for (const [key, download] of downloads) {
    let value = download;
    if (download.status === "downloading") {
      const ref = catalog.parseKey(key);
      const size = ref ? catalog.sizeOf(ref) : 0;
      const step = steps > 0 && size > 0 ? Math.floor((download.receivedBytes / size) * steps) : 0;
      value = { status: "downloading", receivedBytes: steps > 0 ? Math.round((step * size) / steps) : 0 };
    }
    const before = previous?.get(key);
    if (before !== undefined && sameDownload(before, value)) next.set(key, before);
    else {
      next.set(key, value);
      changed = true;
    }
  }
  return !changed && previous ? previous : next;
}

export function sameOffline(a: BookOffline, b: BookOffline): boolean {
  return (
    a.status === b.status &&
    a.failure === b.failure &&
    a.readyChapters === b.readyChapters &&
    a.receivedBytes === b.receivedBytes
  );
}

export function countReady(downloads: Downloads): number {
  let count = 0;
  for (const download of downloads.values()) if (download.status === "ready") count += 1;
  return count;
}

export function hasActiveDownload(downloads: Downloads): boolean {
  for (const download of downloads.values()) if (download.status === "downloading") return true;
  return false;
}

/** Livres ayant quelque chose sur l'appareil ou dans la file, « id:état » séparés par des virgules. */
export function listedBooks(downloads: Downloads): string {
  const ids = new Set<number>();
  for (const key of downloads.keys()) ids.add(Number(key.slice(0, key.indexOf("/"))));
  return [...ids]
    .sort((a, b) => a - b)
    .flatMap((id) => {
      const book = catalog.book(id);
      return book ? [`${id}:${summarizeBook(book, downloads).status}`] : [];
    })
    .join(",");
}

export interface ListedBook {
  readonly book: Book;
  readonly status: BookOffline["status"];
}

/** Lit `listedBooks` et sépare la file (le livre en cours en tête) de ce qui est sur l'appareil. */
export function splitListed(signature: string): { active: ListedBook[]; kept: ListedBook[] } {
  const all = signature.split(",").flatMap((part): ListedBook[] => {
    const [id, status] = part.split(":");
    const book = catalog.book(Number(id));
    return book && status ? [{ book, status: status as BookOffline["status"] }] : [];
  });
  const isActive = ({ status }: ListedBook) => status === "downloading" || status === "queued" || status === "failed";
  return {
    active: all
      .filter(isActive)
      .sort((a, b) => Number(b.status === "downloading") - Number(a.status === "downloading")),
    kept: all.filter((entry) => !isActive(entry)),
  };
}

/** Octets reçus et attendus pour les livres donnés. */
export function totals(books: readonly Book[], downloads: Downloads): { received: number; total: number } {
  let received = 0;
  let total = 0;
  for (const book of books) {
    const offline = summarizeBook(book, downloads);
    received += offline.receivedBytes;
    total += offline.totalBytes;
  }
  return { received, total };
}

/** Ce qu'il reste à demander pour avoir toute la Bible : ni prêt, ni déjà dans la file. */
export function missingFromBible(downloads: Downloads): { refs: ChapterRef[]; bytes: number } {
  const refs: ChapterRef[] = [];
  let bytes = 0;
  for (const book of catalog.books) {
    for (const ref of catalog.chaptersOf(book.id)) {
      const status = downloads.get(catalog.toKey(ref))?.status;
      if (status === "ready" || status === "queued" || status === "downloading") continue;
      refs.push(ref);
      bytes += catalog.sizeOf(ref);
    }
  }
  return { refs, bytes };
}

/** Phrases à lire quand un livre finit, échoue ou est supprimé. Rien pour la simple progression. */
export function announcements(before: string, after: string): string[] {
  const read = (signature: string) =>
    new Map(signature.split(",").flatMap((part) => (part ? [part.split(":") as [string, string]] : [])));
  const old = read(before);
  const now = read(after);
  const messages: string[] = [];
  const name = (id: string) => catalog.book(Number(id))?.name ?? "";
  for (const [id, status] of now) {
    const previous = old.get(id);
    if (previous !== "downloading" && previous !== "queued") continue;
    if (status === "ready") messages.push(`${name(id)} est disponible hors ligne.`);
    if (status === "failed") messages.push(`Échec du téléchargement de ${name(id)}.`);
  }
  for (const [id, status] of old) {
    if (!now.has(id) && (status === "ready" || status === "partial" || status === "failed")) messages.push(`${name(id)} n’est plus sur cet appareil.`);
  }
  return messages;
}

/** Minutes restantes avant l'arrêt, arrondies vers le haut. */
export function sleepLeft(sleepAt: PlayerSnapshot["sleepAt"], now: number): number | "end-of-chapter" | null {
  if (typeof sleepAt !== "number") return sleepAt;
  return Math.max(1, Math.ceil((sleepAt - now) / 60_000));
}

/** Délai avant le prochain changement du nombre de minutes affiché. */
export function nextSleepTick(sleepAt: number, now: number): number {
  const left = Math.max(0, sleepAt - now);
  return left % 60_000 || 60_000;
}

export type PlayCommand = "open" | "play" | "pause";

/** Toucher un chapitre : celui en cours bascule lecture et pause, sans repartir à zéro. */
export function commandFor(snapshot: Pick<PlayerSnapshot, "current" | "status">, ref: ChapterRef): PlayCommand {
  if (snapshot.current.book !== ref.book || snapshot.current.chapter !== ref.chapter) return "open";
  return snapshot.status === "playing" || snapshot.status === "loading" ? "pause" : "play";
}

/** De quoi remplir l'accueil avant que la personne ait ses habitudes. */
const CLASSICS: readonly BookId[] = [19, 43, 1, 20, 40, 45];

/** Accès rapides : les derniers livres écoutés, un favori ou plus, puis les classiques. Toujours six. */
export function homeBooks(heard: Readonly<Partial<Record<ChapterKey, number>>>, favorites: readonly BookId[], first: BookId | null = null): readonly BookId[] {
  const recent = Object.entries(heard)
    .sort(([, a], [, b]) => (b ?? 0) - (a ?? 0))
    .flatMap(([key]) => catalog.parseKey(key)?.book ?? []);
  return [...new Set([...(first === null ? [] : [first]), ...[...new Set(recent)].slice(0, 4), ...favorites, ...CLASSICS])].slice(0, 6);
}
