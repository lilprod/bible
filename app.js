"use strict";

const AUDIO_BASE = "https://www.wordproaudio.net/bibles/app/audio/7";
const STORE = "bible-audio";
const BOOKS = SECTIONS.flatMap((s) => s.books.map(([name, chapters]) => ({ name, chapters })));

const $ = (id) => document.getElementById(id);
const audio = $("audio");
const seek = $("seek");
const player = $("player");

// Livre et chapitre sont numérotés à partir de 1, comme dans les adresses des MP3.
let current = { book: 1, chapter: 1 };
let openBook = null;
let pendingTime = 0; // position à rétablir une fois le MP3 chargé
let dragging = false;
let lastSave = 0;

/* ---------- Mémoire du navigateur ---------- */

function readStore() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; }
}
function save() {
  lastSave = Date.now();
  const time = pendingTime || (audio.ended ? 0 : audio.currentTime);
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...current, time, speed: $("speed").value, auto: $("auto").checked }));
  } catch { /* stockage indisponible : le lecteur marche quand même */ }
}

/* ---------- Navigation ---------- */

const isValid = (b, c) => Number.isInteger(b) && Number.isInteger(c) && !!BOOKS[b - 1] && c >= 1 && c <= BOOKS[b - 1].chapters;

function neighbour(step) {
  const { book, chapter } = current;
  if (isValid(book, chapter + step)) return { book, chapter: chapter + step };
  const other = BOOKS[book - 1 + step];
  return other ? { book: book + step, chapter: step > 0 ? 1 : other.chapters } : null;
}
function fromHash() {
  const m = /^#(\d+)\/(\d+)$/.exec(location.hash);
  return m && isValid(+m[1], +m[2]) ? { book: +m[1], chapter: +m[2] } : null;
}

/* ---------- Bibliothèque ---------- */

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function buildLibrary() {
  let column, number = 0;
  for (const section of SECTIONS) {
    if (column?.dataset.testament !== section.testament) {
      column = el("section", {}, el("h2", { textContent: section.testament }));
      column.dataset.testament = section.testament;
      $("library").append(column);
    }
    const shelf = el("div", { className: "shelf" });
    for (const [name, chapters] of section.books) {
      const book = ++number;
      const spine = el("button", { type: "button", className: "spine", title: `${name}, ${chapters} chapitre${chapters > 1 ? "s" : ""}` }, el("span", { textContent: name }));
      spine.dataset.book = book;
      spine.style.setProperty("--chapters", chapters);
      spine.style.setProperty("--cover", section.color);
      spine.setAttribute("aria-expanded", "false");
      spine.addEventListener("click", () => showBook(openBook === book ? null : book));
      shelf.append(spine);
    }
    column.append(el("h3", { textContent: section.name }), shelf);
  }
}

const spineOf = (book) => document.querySelector(`.spine[data-book="${book}"]`);

function showBook(book) {
  openBook = book;
  document.querySelector(".chapters")?.remove();
  document.querySelectorAll(".spine").forEach((s) => s.setAttribute("aria-expanded", String(+s.dataset.book === book)));
  if (!book) return;
  const grid = el("div");
  for (let chapter = 1; chapter <= BOOKS[book - 1].chapters; chapter++) {
    const button = el("button", { type: "button", textContent: chapter });
    button.setAttribute("aria-label", `${BOOKS[book - 1].name} ${chapter}`);
    button.addEventListener("click", () => { load({ book, chapter }); play(); });
    grid.append(button);
  }
  spineOf(book).parentElement.after(el("div", { className: "chapters" }, el("p", { textContent: BOOKS[book - 1].name }), grid));
  markCurrent();
}

function markCurrent() {
  document.querySelectorAll(".spine").forEach((s) => s.classList.toggle("current", +s.dataset.book === current.book));
  document.querySelectorAll(".chapters button").forEach((b, i) => {
    if (openBook === current.book && i + 1 === current.chapter) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  });
}

/* ---------- Lecture ---------- */

function load(target, time = 0) {
  const followBook = openBook === current.book && target.book !== current.book;
  current = { book: target.book, chapter: target.chapter };
  pendingTime = time;
  showError(null);
  audio.src = `${AUDIO_BASE}/${current.book}/${current.chapter}.mp3`;
  audio.playbackRate = audio.defaultPlaybackRate = +$("speed").value;

  const title = `${BOOKS[current.book - 1].name} ${current.chapter}`;
  $("now").textContent = title;
  document.title = `${title} – Bible audio`;
  history.replaceState(null, "", `#${current.book}/${current.chapter}`);
  $("prev").disabled = !neighbour(-1);
  $("next").disabled = !neighbour(1);
  seek.max = 0;
  $("duration").textContent = "–:––";
  showTime(time);
  if (followBook) showBook(current.book); else markCurrent();
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "Bible Louis Segond 1910", album: BOOKS[current.book - 1].name });
  }
  save();
}

function play() {
  // Les échecs de chargement passent par l'événement « error ». Un refus de
  // lecture automatique laisse simplement le bouton sur « Lire ».
  audio.play().catch(() => {});
}
function go(step) {
  const target = neighbour(step);
  if (!target) return;
  const wasPlaying = !audio.paused;
  load(target);
  if (wasPlaying) play();
}
function seekTo(time) {
  if (!Number.isFinite(audio.duration)) return;
  audio.currentTime = Math.min(Math.max(time, 0), audio.duration);
  save();
}

function format(seconds) {
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return (h ? `${h}:${String(m).padStart(2, "0")}` : m) + ":" + String(s % 60).padStart(2, "0");
}
function showTime(time) {
  $("elapsed").textContent = format(time);
  seek.setAttribute("aria-valuetext", format(time));
  if (!dragging) seek.value = time;
}
function showError(text) {
  $("message").hidden = !text;
  $("message").firstElementChild.textContent = text || "";
}

audio.addEventListener("loadedmetadata", () => {
  seek.max = Math.floor(audio.duration);
  $("duration").textContent = format(audio.duration);
  if (pendingTime) audio.currentTime = Math.min(pendingTime, audio.duration);
  pendingTime = 0;
});
audio.addEventListener("timeupdate", () => {
  if (pendingTime) return;
  if (!dragging) showTime(audio.currentTime);
  if (Date.now() - lastSave > 5000) save();
});
for (const type of ["play", "pause"]) {
  audio.addEventListener(type, () => {
    player.classList.toggle("playing", !audio.paused);
    $("play").setAttribute("aria-label", audio.paused ? "Lire" : "Mettre en pause");
    if (type === "pause") save();
  });
}
audio.addEventListener("ended", () => {
  const target = neighbour(1);
  if ($("auto").checked && target) { load(target); play(); }
});
audio.addEventListener("error", () => {
  pendingTime = pendingTime || audio.currentTime;
  audio.pause();
  showError("Ce chapitre ne se charge pas. Vérifiez votre connexion.");
});

/* ---------- Commandes ---------- */

const toggle = () => (audio.paused ? play() : audio.pause());
const skip = (seconds) => seekTo(audio.currentTime + seconds);

$("play").addEventListener("click", toggle);
$("prev").addEventListener("click", () => go(-1));
$("next").addEventListener("click", () => go(1));
$("back").addEventListener("click", () => skip(-15));
$("forward").addEventListener("click", () => skip(15));
$("retry").addEventListener("click", () => { load(current, pendingTime); play(); });
$("now").addEventListener("click", () => {
  showBook(current.book);
  // Les dos sont en écriture verticale : « inline » est ici l'axe vertical.
  spineOf(current.book).scrollIntoView({ inline: "start" });
});
seek.addEventListener("input", () => { dragging = true; showTime(+seek.value); });
seek.addEventListener("change", () => { dragging = false; seekTo(+seek.value); });
$("speed").addEventListener("change", () => { audio.playbackRate = audio.defaultPlaybackRate = +$("speed").value; save(); });
$("auto").addEventListener("change", save);
document.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.target.closest("button, input, select, a")) return;
  e.preventDefault();
  toggle();
});
window.addEventListener("hashchange", () => {
  const target = fromHash();
  if (target && (target.book !== current.book || target.chapter !== current.chapter)) { load(target); showBook(target.book); }
});
window.addEventListener("pagehide", save);

if ("mediaSession" in navigator) {
  const actions = {
    play, pause: () => audio.pause(),
    previoustrack: () => go(-1), nexttrack: () => go(1),
    seekbackward: () => skip(-15), seekforward: () => skip(15),
    seekto: (d) => seekTo(d.seekTime),
  };
  for (const [name, handler] of Object.entries(actions)) {
    try { navigator.mediaSession.setActionHandler(name, handler); } catch { /* action non gérée */ }
  }
}

/* ---------- Démarrage ---------- */

const stored = readStore();
if ([...$("speed").options].some((o) => o.value === stored.speed)) $("speed").value = stored.speed;
if (typeof stored.auto === "boolean") $("auto").checked = stored.auto;

buildLibrary();
const linked = fromHash();
const resume = isValid(stored.book, stored.chapter) ? stored : null;
const start = linked || resume || current;
const samePlace = resume && start.book === resume.book && start.chapter === resume.chapter;
load(start, samePlace && resume.time > 0 ? resume.time : 0);
showBook(current.book);
new ResizeObserver(() => document.documentElement.style.setProperty("--player-height", `${player.offsetHeight}px`)).observe(player);
