import { useState, useSyncExternalStore } from "react";
import { useStatuses } from "../app/hooks";
import { favoriteBooks } from "../app/kept";
import { catalog } from "../data";
import { EmptyState, PageTitle, Pills, Section, summarizeBook } from "../ui";
import { kept, type LibraryFilter } from "./filters";
import { BibleProgress } from "./Progression";
import { MenuButton } from "./MainMenu";
import styles from "./screens.module.css";
import { Books } from "./SearchScreen";

const FILTERS = [
  { value: "tous", label: "Tous" },
  { value: "ancien", label: "Ancien Testament" },
  { value: "nouveau", label: "Nouveau Testament" },
  { value: "favoris", label: "Favoris" },
  { value: "appareil", label: "Sur l’appareil" },
] as const satisfies readonly { value: LibraryFilter; label: string }[];

export function LibraryScreen() {
  const downloads = useStatuses();
  const [filter, setFilter] = useState(kept.library);
  const ids = useSyncExternalStore(favoriteBooks.subscribe, favoriteBooks.get);
  const favorites = catalog.books.filter((book) => ids.includes(book.id));
  const ready = catalog.books.filter((book) => summarizeBook(book, downloads).readyChapters > 0);
  const old = catalog.books.filter((book) => book.testament === "ancien");
  const recent = catalog.books.filter((book) => book.testament === "nouveau");
  return (
    <>
      <PageTitle before={<MenuButton />}>Bibliothèque</PageTitle>
      <Pills
        label="Filtrer les livres"
        options={FILTERS}
        value={filter}
        onChange={(value) => {
          kept.library = value;
          setFilter(value);
        }}
      />
      <div className={styles.listed}>
        {filter === "tous" && (
          <>
            <BibleProgress />
            {favorites.length > 0 && (
              <Section title="Livres favoris">
                <Books books={favorites} flat />
              </Section>
            )}
            <Section title="Ancien Testament">
              <Books books={old} />
            </Section>
            <Section title="Nouveau Testament">
              <Books books={recent} />
            </Section>
          </>
        )}
        {filter === "ancien" && <Books books={old} />}
        {filter === "nouveau" && <Books books={recent} />}
        {filter === "favoris" &&
          (favorites.length > 0 ? <Books books={favorites} flat /> : <EmptyState title="Aucun livre favori" text="Ouvrez un livre et touchez l’étoile pour le retrouver ici." />)}
        {filter === "appareil" &&
          (ready.length > 0 ? <Books books={ready} flat /> : <EmptyState title="Aucun livre sur cet appareil" text="Ouvrez un livre et touchez Télécharger pour l’écouter sans connexion." />)}
      </div>
    </>
  );
}
