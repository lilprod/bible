/** Page de présentation : la frise des 66 livres et l'écoute du premier chapitre de chacun. */
import { countPresentation } from "../app/audience";
import { aboutBook, bookCover, catalog, audioUrl, coverUrl } from "../data";
import { formatDuration, formatTime, plural } from "../ui/format";

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`presentation/index.html : #${id} manque`);
  return element as T;
};

const range = find<HTMLInputElement>("livre");
const shelf = find("frise");
const picture = find<HTMLImageElement>("tableau");
const button = find<HTMLButtonElement>("ecouter");
const heading = find("nom");
const detail = find("detail");
const subject = find("sujet");
const status = find("etat");

const audio = new Audio();
audio.preload = "none";

let shown = 1;
/** Livre dont le premier chapitre est chargé dans `audio`. */
let loaded = 0;
let wanted = false;

function describe(): void {
  const book = catalog.book(shown);
  if (!book) return;
  const total = book.durations.reduce((sum, seconds) => sum + seconds, 0);
  const started = loaded === shown && (wanted || audio.currentTime > 0);
  detail.textContent = started
    ? `Chapitre 1, ${formatTime(audio.currentTime)} sur ${formatTime(book.durations[0] ?? null)}`
    : `${plural(book.sizes.length, "chapitre")}, ${formatDuration(total)} d’écoute`;
  button.dataset.playing = String(wanted);
  button.setAttribute("aria-label", wanted ? "Pause" : `Écouter ${book.name} 1`);
}

function show(id: number): void {
  const book = catalog.book(id);
  if (!book) return;
  shown = id;
  shelf.style.setProperty("--at", String((id - 1) / 65));
  range.setAttribute("aria-valuetext", `${book.name}, livre ${id} sur 66`);
  heading.textContent = book.name;
  subject.textContent = aboutBook(id);
  // La petite image suit le doigt, la moyenne arrive ensuite.
  const { key } = bookCover(id);
  picture.src = coverUrl(key, "s");
  const sharp = new Image();
  sharp.onload = () => {
    if (shown === id) picture.src = sharp.src;
  };
  sharp.src = coverUrl(key, "m");
  describe();
}

function pause(): void {
  wanted = false;
  audio.pause();
  describe();
}

function play(): void {
  status.textContent = "";
  if (loaded !== shown) {
    loaded = shown;
    audio.src = audioUrl({ book: shown, chapter: 1 });
  }
  wanted = true;
  describe();
  audio.play().catch((error: unknown) => {
    // Un autre livre a été choisi entre-temps : rien à signaler.
    if (error instanceof DOMException && error.name === "AbortError") return;
    fail();
  });
}

function fail(): void {
  loaded = 0;
  pause();
  status.textContent = "Ce chapitre ne se lance pas. Vérifiez votre connexion, puis réessayez.";
}

range.addEventListener("input", () => {
  status.textContent = "";
  show(range.valueAsNumber);
});
// Doigt levé : si un livre s'écoutait, on passe au nouveau.
range.addEventListener("change", () => {
  if (wanted && loaded !== shown) play();
});
button.addEventListener("click", () => (wanted && loaded === shown ? pause() : play()));
audio.addEventListener("timeupdate", describe);
audio.addEventListener("pause", () => {
  // Pause du système (appel, casque débranché) ; un changement de livre relance aussitôt.
  if (audio.paused && !audio.ended && loaded === shown) pause();
});
// Réseau perdu en pleine écoute.
audio.addEventListener("error", () => {
  if (wanted) fail();
});
audio.addEventListener("ended", () => {
  audio.currentTime = 0;
  loaded = 0;
  pause();
});

const menu = find<HTMLButtonElement>("menu");
const links = find("sommaire");
const setMenu = (open: boolean): void => menu.setAttribute("aria-expanded", String(open));
const outside = (target: EventTarget | null): boolean =>
  !(target instanceof Node && (menu.contains(target) || links.contains(target)));

menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
links.addEventListener("click", (event) => {
  if (event.target instanceof HTMLAnchorElement) setMenu(false);
});
document.addEventListener("pointerdown", (event) => {
  if (outside(event.target)) setMenu(false);
});
document.addEventListener("focusin", (event) => {
  if (outside(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || menu.getAttribute("aria-expanded") !== "true") return;
  setMenu(false);
  menu.focus();
});

// Le navigateur peut rétablir la position du curseur au retour sur la page.
show(range.valueAsNumber);
window.addEventListener("load", countPresentation, { once: true });
