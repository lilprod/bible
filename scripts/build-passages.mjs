/** Ajoute à l'application le texte des versets choisis dans src/data/themes.ts : node scripts/build-passages.mjs */
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { URL } from "node:url";
import { THEMES } from "../src/data/themes.ts";

const root = new URL("../", import.meta.url);
const passages = {};
for (const ref of THEMES.flatMap((theme) => theme.passages)) {
  const [book, chapter, first, last = first] = ref;
  const verses = JSON.parse(readFileSync(new URL(`public/texte/${book}.json`, root), "utf8"))[chapter - 1];
  const from = verses.findIndex(([number]) => number === first);
  const to = verses.findIndex(([number]) => number === last);
  const key = ref.join("/");
  if (from < 0 || to < from) throw new Error(`Verset introuvable : ${key}`);
  if (key in passages) throw new Error(`Verset en double : ${key}`);
  // Places dans le chapitre, puis le texte.
  passages[key] = [from, to, verses.slice(from, to + 1).map(([, text]) => text).join(" ")];
}
writeFileSync(new URL("src/data/passages.json", root), `${JSON.stringify(passages, null, 1)}\n`);
process.stdout.write(`${Object.keys(passages).length} passages\n`);
