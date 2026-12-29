/** Filtres et recherche gardés quand on revient d'un livre ; un onglet touché repart, lui, de zéro. */
export type HomeFilter = "tout" | "ancien" | "nouveau" | "appareil";
export type LibraryFilter = "tous" | "ancien" | "nouveau" | "favoris" | "appareil";

const START: { home: HomeFilter; library: LibraryFilter; query: string } = { home: "tout", library: "tous", query: "" };

export const kept = { ...START };
export const forgetFilters = () => void Object.assign(kept, START);
