import { useState } from "react";
import { useOnline, usePlayer, useStatuses } from "../app/hooks";
import { listenedIn } from "../app/progress";
import { SEARCH } from "../app/routes";
import { searchBooks, searchStories, searchThemes } from "../app/search";
import { hasStarted, navigation, playChapter } from "../app/services";
import { bookCover, catalog, SECTIONS, STORIES, THEMES } from "../data";
import type { Book, ChapterRef } from "../types";
import { Backdrop, BookList, Button, CardGrid, Categories, ChapterList, ChevronLeftIcon, downloadOf, PageTitle, plural, SearchField, Section, summarizeBook } from "../ui";
import { openBook, storyCard } from "./cards";
import { kept } from "./filters";
import { ThemeList } from "./Passages";
import { useProgress } from "./Progression";
import { MenuButton } from "./MainMenu";
import styles from "./screens.module.css";

/** Une ligne par livre, avec son état et l'écoute en cours. */
export function Books({ books, flat }: { books: readonly Book[]; flat?: boolean }) {
  const downloads = useStatuses();
  const online = useOnline();
  const heard = useProgress();
  const current = usePlayer((s) => (hasStarted() ? s.current.book : null));
  const items = books.map((book) => ({ book, offline: summarizeBook(book, downloads), listened: listenedIn(book.id, heard) }));
  return <BookList items={items} current={current} online={online} onOpen={openBook} flat={flat ?? false} />;
}

function Results({ query }: { query: string }) {
  const downloads = useStatuses();
  const result = searchBooks(catalog.books, query);
  if (result === null) return null;
  const { books, chapters } = result;
  const stories = searchStories(STORIES, query);
  const themes = searchThemes(THEMES, query);
  const found = new Intl.ListFormat("fr").format([books.length > 0 && plural(books.length, "livre"), stories.length > 0 && plural(stories.length, "récit"), themes.length > 0 && plural(themes.length, "thème")].filter((part) => part !== false));
  const item = (ref: ChapterRef) => ({
    ref,
    label: catalog.label(ref),
    bytes: catalog.sizeOf(ref),
    available: downloadOf(downloads, ref)?.status === "ready",
  });
  return (
    <>
      <p className={styles.found} role="status">
        {found === "" ? `Rien ne correspond à « ${query.trim()} ». Essayez le nom d’un livre, d’un personnage ou d’un thème.` : `${found} pour « ${query.trim()} »`}
      </p>
      {themes.length > 0 && (
        <Section title="Versets par thème">
          <ThemeList themes={themes} />
        </Section>
      )}
      {chapters.length > 0 && (
        <Section title="Écouter">
          <ChapterList items={chapters.map(item)} onPlay={playChapter} />
        </Section>
      )}
      {books.length > 0 && (
        <Section title="Livres">
          <Books books={books} flat />
        </Section>
      )}
      {stories.length > 0 && (
        <Section title="Récits">
          <CardGrid items={stories.map(({ ref }) => storyCard(ref))} />
        </Section>
      )}
    </>
  );
}

export function SearchScreen() {
  const [query, setQuery] = useState(kept.query);
  return (
    <>
      <PageTitle before={<MenuButton />}>Recherche</PageTitle>
      <SearchField
        label="Livre, chapitre, récit, thème"
        value={query}
        onChange={(value) => {
          kept.query = value;
          setQuery(value);
        }}
      />
      {query.trim() !== "" ? (
        <Results query={query} />
      ) : (
        <>
          <Section title="Versets par thème">
            <ThemeList themes={THEMES} />
          </Section>
          <Section title="Parcourir la Bible">
            <Categories
              items={SECTIONS.map(({ id, name, color, cover }) => ({
                key: id,
                name,
                color,
                cover: bookCover(Number(cover)),
                onSelect: () => navigation.go({ screen: "section", section: id }),
              }))}
            />
          </Section>
        </>
      )}
    </>
  );
}

export function SectionScreen({ id }: { id: number }) {
  const section = SECTIONS[id - 1];
  if (!section) return null;
  const books = catalog.books.filter((book) => book.section === section.name);
  return (
    <>
      <Backdrop color={section.color} />
      <Button variant="quiet" className={styles.back} icon={<ChevronLeftIcon size={20} />} onClick={() => navigation.backTo(SEARCH)}>
        Recherche
      </Button>
      <PageTitle>{section.name}</PageTitle>
      <Books books={books} flat />
    </>
  );
}
