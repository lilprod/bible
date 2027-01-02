/** Quelqu'un qui écoute depuis une semaine. S'exécute dans la page, avant l'application. */
export function fillHistory(): void {
  if (localStorage.getItem("bible-audio-recents") !== null) return;
  const day = 86_400;
  const now = Math.floor(Date.now() / 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  const key = (before: number) => {
    const date = new Date();
    date.setDate(date.getDate() - before);
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  };
  const recent = (book: number, chapter: number, at: number, seconds: number) => ({ ref: { book, chapter }, at, seconds });
  const values = {
    "bible-audio": { book: 43, chapter: 4, time: 154, speed: 1, auto: true, listened: true },
    "bible-audio-recents": [recent(43, 4, now, 154), recent(43, 3, now - day, 0), recent(8, 2, now - 3 * day, 75), recent(19, 23, now - 20 * day, 0)],
    "bible-audio-temps": { [key(0)]: 1500, [key(1)]: 4260, [key(2)]: 900, [key(3)]: 2400, [key(5)]: 600 },
    "bible-audio-progression": { "8/1": now - 4 * day, "8/2": now - 4 * day, "8/3": now - 3 * day, "8/4": now - 3 * day, "43/1": now, "43/2": now, "43/3": now },
    "bible-audio-livres-favoris": [8],
    "bible-audio-versets-surlignes": [{ ref: { book: 19, chapter: 23 }, place: 0, verse: [1, "Cantique de David. L’Éternel est mon berger\u00a0: je ne manquerai de rien."] }],
    "bible-audio-marque-pages": [{ id: "a", ref: { book: 8, chapter: 2 }, seconds: 12, note: "Ruth glane dans le champ" }],
  };
  for (const [name, value] of Object.entries(values)) localStorage.setItem(name, JSON.stringify(value));
}
