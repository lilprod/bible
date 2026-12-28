import { useState, useSyncExternalStore } from "react";
import { useOnline, usePlayer, useStatuses } from "../app/hooks";
import { favoriteBooks } from "../app/kept";
import { listenedIn } from "../app/progress";
import { searchBooks } from "../app/search";
import { hasStarted, navigation, playChapter } from "../app/services";
import { catalog } from "../data";
import type { Book, BookId } from "../types";
import { BookList, Button, ChapterList, downloadOf, PageTitle, plural, SearchField, Section, Shelf, summarizeBook, type BookListItem } from "../ui";
import { BibleProgress, useProgress } from "./Progression";
import styles from "./screens.module.css";

/** Livre pointé sur l'étagère, retrouvé quand on revient. */
let shelfSelection: BookId | null = null;
/** Recherche gardée quand on revient d'un livre ; l'onglet, lui, rouvre la Bibliothèque entière. */
let lastQuery = "";
export const forgetSearch = () => {
  lastQuery = "";
};

const openBook = (id: BookId) => navigation.go({ screen: "book", book: id });
const open = (book: Book) => openBook(book.id);

interface ResultsProps {
  query: string;
  items: readonly BookListItem[];
  current: BookId | null;
  online: boolean;
}

function Results({ query, items, current, online }: ResultsProps) {
  const downloads = useStatuses();
  const result = searchBooks(catalog.books, query);
  if (result === null) return null;
  const { books, chapters } = result;
  return (
    <>
      <p className={styles.found} role="status">
        {books.length === 0 ? `Aucun livre ne correspond à « ${query.trim()} ».` : `${plural(books.length, "livre")} pour « ${query.trim()} »`}
      </p>
      {chapters.length > 0 && (
        <Section title="Écouter">
          <ChapterList
            items={chapters.map((ref) => ({
              ref,
              label: catalog.label(ref),
              bytes: catalog.sizeOf(ref),
              available: downloadOf(downloads, ref)?.status === "ready",
            }))}
            onPlay={playChapter}
          />
        </Section>
      )}
      {books.length > 0 && (
        <Section title="Livres">
          <BookList items={items.filter((item) => books.includes(item.book))} current={current} online={online} onOpen={open} />
        </Section>
      )}
    </>
  );
}

export function LibraryScreen() {
  const downloads = useStatuses();
  const online = useOnline();
  const current = usePlayer((s) => (hasStarted() ? s.current.book : null));
  const [selected, setSelected] = useState(() => shelfSelection ?? current ?? 1);
  const [query, setQuery] = useState(lastQuery);
  const heard = useProgress();
  const items = catalog.books.map((book) => ({ book, offline: summarizeBook(book, downloads), listened: listenedIn(book.id, heard) }));
  const favorites = useSyncExternalStore(favoriteBooks.subscribe, favoriteBooks.get);
  const kept = items.filter((item) => favorites.includes(item.book.id));
  return (
    <>
      <PageTitle>Bibliothèque</PageTitle>
      <SearchField
        label="Chercher un livre"
        value={query}
        onChange={(value) => {
          lastQuery = value;
          setQuery(value);
        }}
      />
      {query.trim() !== "" ? (
        <Results query={query} items={items} current={current} online={online} />
      ) : (
        <>
          <div className={styles.shelf}>
            <Shelf
              books={catalog.books}
              selected={selected}
              onSelect={(id) => {
                shelfSelection = id;
                setSelected(id);
              }}
              onOpen={openBook}
              isReady={(book) => items[book.id - 1]?.offline.status === "ready"}
            />
          </div>
          <BibleProgress />
          {kept.length > 0 && (
            <Section title="Livres favoris">
              <BookList items={kept} current={current} online={online} onOpen={open} />
            </Section>
          )}
          <Section
            title="Ancien Testament"
            aside={
              <Button
                variant="quiet"
                onClick={() => {
                  const target = document.getElementById("nouveau");
                  target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                  target?.focus({ preventScroll: true });
                }}
              >
                Aller au Nouveau
              </Button>
            }
          >
            <BookList items={items.filter((i) => i.book.testament === "ancien")} current={current} online={online} onOpen={open} />
          </Section>
          <div id="nouveau" tabIndex={-1}>
            <Section title="Nouveau Testament">
              <BookList items={items.filter((i) => i.book.testament === "nouveau")} current={current} online={online} onOpen={open} />
            </Section>
          </div>
        </>
      )}
    </>
  );
}
