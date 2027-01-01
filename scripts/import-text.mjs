/**
 * Texte de la Bible : convertit la « French Holy Bible - Louis Segond » de WordProject en un fichier par livre.
 * Usage : node scripts/import-text.mjs <dossier fr extrait du ZIP> (voir docs/texte.md)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

const root = new URL("..", import.meta.url);
const NAMED = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", eacute: "é", Eacute: "É", egrave: "è", agrave: "à",
  ecirc: "ê", acirc: "â", icirc: "î", ocirc: "ô", ucirc: "û", iuml: "ï", euml: "ë", ugrave: "ù", ccedil: "ç" };

/** Fautes de la source : un numéro écrit deux fois, deux oubliés, et un mot. */
const FIXES = {
  "19/18": [/(id="2">2<\/span>\s*)\(18:2\)/, "$1(18:3)"],
  "19/69": [/(id="1">\s*1\s*<\/span(?:--)?>)/, "$1 (69:2) "],
  "11/22": [/(id="43">43<\/span>)/, "$1 (22:44) "],
  "19/75": ["Ne détruits pas", "Ne détruis pas"],
};

const decode = (text) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
    if (hex || dec) return String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec));
    if (!(name in NAMED)) throw new Error(`Entité inconnue : ${all}`);
    return NAMED[name];
  });

/** Apostrophes, guillemets, « œ » et espaces insécables du français. Les mots ne changent pas. */
export const typeset = (text) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/'/g, "’")
    .replace(/<<([^<>]*)>>|"([^"]*)"/g, (_, angled, straight) => `«${angled ?? straight}»`)
    .replace(/^> ?/, "")
    .replace(/,,/g, ",")
    .replace(/ ,(?: |(?=\S))/g, ", ")
    .replace(/\.\.\./g, "…")
    .replace(/(^| )-Pause/g, "$1– Pause")
    .replace(/oe(?=u|il)/g, "œ")
    .replace(/Oe(?=u|il)/g, "Œ")
    .replace(/ ?([:;!?»])/g, "\u00a0$1")
    .replace(/« ?/g, "«\u00a0")
    .replace(/([!?])\u00a0(?=[!?])/g, "$1");

/**
 * Versets d'une page, dans l'ordre : `{ chapter, verse, text }`, avec les numéros de la Segond.
 * La page est découpée comme une Bible anglaise. Là où la Segond compte autrement, elle donne son numéro
 * entre parenthèses, avant le texte, et parfois seul en fin de verset.
 */
export function readVerses(html, page) {
  const body = /<div[^>]*id="textBody"[^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1].replace(/<h3>[\s\S]*?<\/h3>/i, "");
  if (body === undefined) throw new Error("Texte introuvable");
  const flat = decode(
    body
      .replace(/<(?:!--\s*)?span class="verse" id="\d*">\s*(\d+)\s*<\/span\s*(?:--)?>/gi, " ⟦$1⟧ ")
      .replace(/<!--[\s\S]*?-->|<[^>]+>/g, " "),
  );
  const verses = [];
  let marked = null;
  let next = { chapter: page, verse: 1 };
  for (const token of flat.split(/(⟦\d+⟧|\(\d+[:.]\d+b?\)?)/)) {
    const number = /^⟦(\d+)/.exec(token);
    const mark = /^\((\d+)[:.](\d+)/.exec(token);
    if (number) next = { chapter: page, verse: Number(number[1]) };
    else if (mark) {
      // Deux numéros de suite sans texte : le premier était celui du verset d'avant.
      if (marked && verses.length > 0) Object.assign(verses.at(-1), marked);
      marked = { chapter: Number(mark[1]), verse: Number(mark[2]) };
    } else if (token.trim() !== "") {
      const place = marked ?? next;
      const last = verses.at(-1);
      if (last?.chapter === place.chapter && last.verse === place.verse) last.text += ` ${token}`;
      else verses.push({ ...place, text: token });
      marked = null;
      next = place;
    }
  }
  return verses.map((verse) => ({ ...verse, text: typeset(verse.text) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const source = process.argv[2];
  if (!source) throw new Error("Indiquez le dossier qui contient 01, 02… 66");
  const sizes = JSON.parse(readFileSync(new URL("src/data/sizes.json", root), "utf8"));
  const out = fileURLToPath(new URL("public/texte/", root));
  mkdirSync(out, { recursive: true });
  let total = 0;
  const jumps = [];
  for (const [book, chapters] of Object.entries(sizes)) {
    const text = chapters.map((_, index) => {
      const file = join(source, book.padStart(2, "0"), `${index + 1}.htm`);
      if (!existsSync(file)) throw new Error(`Page absente : ${file}`);
      try {
        const fix = FIXES[`${book}/${index + 1}`];
        const html = readFileSync(file, "utf8");
        if (fix && html.replace(...fix) === html) throw new Error("Correction sans objet");
        return readVerses(fix ? html.replace(...fix) : html, index + 1);
      } catch (error) {
        throw new Error(`${file} : ${error.message}`, { cause: error });
      }
    });
    // D'un verset au suivant, d'une page à l'autre, les numéros se suivent sans trou ni répétition.
    text.flat().forEach((verse, index, all) => {
      const before = all[index - 1] ?? { chapter: 1, verse: 0 };
      const follows = verse.chapter === before.chapter ? verse.verse === before.verse + 1 : verse.chapter === before.chapter + 1 && verse.verse === 1;
      if (!follows) jumps.push(`${book} : ${before.chapter}:${before.verse}, puis ${verse.chapter}:${verse.verse}`);
    });
    total += text.flat().length;
    // Le numéro seul, ou « 5:21 » quand le verset appartient à un autre chapitre de la Segond.
    const lines = text.map((verses, index) => verses.map(({ chapter, verse, text: words }) => [chapter === index + 1 ? verse : `${chapter}:${verse}`, words]));
    writeFileSync(join(out, `${book}.json`), `${JSON.stringify(lines)}\n`);
  }
  process.stdout.write(`${Object.keys(sizes).length} livres, ${total} versets\n${jumps.map((jump) => `Numéros à vérifier, livre ${jump}\n`).join("")}`);
}
