import { useState, useSyncExternalStore } from "react";
import { useOnline, usePlayer, useStatuses } from "../app/hooks";
import { favoriteBooks } from "../app/kept";
import { listenedIn } from "../app/progress";
import { hasStarted, navigation } from "../app/services";
import { catalog } from "../data";
import type { Book, BookId } from "../types";
import { BookList, Button, PageTitle, Section, Shelf, summarizeBook } from "../ui";
import { BibleProgress, useProgress } from "./Progression";

/** Livre pointé sur l'étagère, retrouvé quand on revient. */
let shelfSelection: BookId | null = null;

const openBook = (id: BookId) => navigation.go({ screen: "book", book: id });
const open = (book: Book) => openBook(book.id);

export function LibraryScreen() {
  const downloads = useStatuses();
  const online = useOnline();
  const current = usePlayer((s) => (hasStarted() ? s.current.book : null));
  const [selected, setSelected] = useState(() => shelfSelection ?? current ?? 1);
  const heard = useProgress();
  const items = catalog.books.map((book) => ({ book, offline: summarizeBook(book, downloads), listened: listenedIn(book.id, heard) }));
  const favorites = useSyncExternalStore(favoriteBooks.subscribe, favoriteBooks.get);
  const kept = items.filter((item) => favorites.includes(item.book.id));
  return (
    <>
      <PageTitle>Bibliothèque</PageTitle>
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
  );
}
