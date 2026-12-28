import { createValue } from "./store";

/** Aussi lu par le script de index.html, qui évite un éclair blanc à l'ouverture. */
export const APPEARANCE_KEY = "bible-audio-apparence";

export const THEMES = [
  { id: "auto", name: "Automatique" },
  { id: "light", name: "Clair" },
  { id: "dark", name: "Sombre" },
] as const;

/** Teintes de surligneur : le texte noir y reste lisible (7:1 au moins, vérifié par les tests). */
export const MARKS = [
  { id: "jaune", name: "Jaune", color: "#ffd02e" },
  { id: "orange", name: "Orange", color: "#ffab5c" },
  { id: "rose", name: "Rose", color: "#ff9ec4" },
  { id: "violet", name: "Violet", color: "#c4adff" },
  { id: "bleu", name: "Bleu", color: "#7cc7ff" },
  { id: "vert", name: "Vert", color: "#7fe08a" },
] as const;

export type Theme = (typeof THEMES)[number]["id"];
export type Mark = (typeof MARKS)[number]["id"];

export interface Appearance {
  readonly theme: Theme;
  readonly mark: Mark;
}

/** Chaque champ absent ou invalide prend sa valeur par défaut. */
export function parseAppearance(text: string | null): Appearance {
  let data: unknown = null;
  try {
    data = JSON.parse(text ?? "null");
  } catch {
    // Données illisibles : valeurs par défaut.
  }
  const { theme, mark } = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  return {
    theme: THEMES.find(({ id }) => id === theme)?.id ?? "auto",
    mark: MARKS.find(({ id }) => id === mark)?.id ?? "jaune",
  };
}

export const markColor = (mark: Mark): string => MARKS.find(({ id }) => id === mark)?.color ?? MARKS[0].color;

function read(): Appearance {
  try {
    return parseAppearance(localStorage.getItem(APPEARANCE_KEY));
  } catch {
    return parseAppearance(null);
  }
}

export const appearance = createValue<Appearance>(parseAppearance(null));

function show(next: Appearance): void {
  const root = document.documentElement;
  if (next.theme === "auto") delete root.dataset.theme;
  else root.dataset.theme = next.theme;
  root.style.setProperty("--mark", markColor(next.mark));
  // Couleur des barres du système : une par thème, ou la même deux fois si le thème est forcé.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const dark = next.theme === "auto" ? meta.media.includes("dark") : next.theme === "dark";
    meta.content = dark ? "#000000" : "#ffffff";
  });
  appearance.set(next);
}

/** À appeler une fois, avant le premier rendu. Suit aussi les autres onglets. */
export function startAppearance(): void {
  show(read());
  window.addEventListener("storage", ({ key }) => {
    if (key === null || key === APPEARANCE_KEY) show(read());
  });
}

export function changeAppearance(change: Partial<Appearance>): void {
  const next = { ...appearance.get(), ...change };
  show(next);
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next));
  } catch {
    // Sans stockage, le choix vaut pour cette ouverture.
  }
}
