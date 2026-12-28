// Mesure la taille de chaque MP3 (requêtes HEAD uniquement, jamais de téléchargement)
// et écrit src/data/sizes.json une fois tous les chapitres mesurés.
//
// Usage : NODE_USE_ENV_PROXY=1 node scripts/measure-sizes.mjs
// Réseau : HTTPS_PROXY est lu grâce à NODE_USE_ENV_PROXY=1 ; le certificat du proxy
// vient de NODE_EXTRA_CA_CERTS. La vérification TLS n'est jamais désactivée.

import { readFileSync, writeFileSync, existsSync, unlinkSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import console from "node:console";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BOOKS_FILE = join(ROOT, "legacy", "books.js");
const OUTPUT_FILE = join(ROOT, "src", "data", "sizes.json");
// Progression hors dépôt : supprimée à la fin si tout est complet.
const PROGRESS_FILE = join(tmpdir(), "bible-audio-measure-progress.json");

const BASE_URL = "https://www.wordproaudio.net/bibles/app/audio/7";
const CONCURRENCY = 2;
const TIMEOUT_MS = 30_000;
const ATTEMPTS = 3;
const BACKOFF_MS = [2_000, 6_000];

/** Nombre de chapitres par livre, lu dans legacy/books.js (ordre = numéro du livre). */
function readChapterCounts() {
  const source = readFileSync(BOOKS_FILE, "utf8");
  const counts = [];
  for (const match of source.matchAll(/\["([^"]+)", (\d+)\]/g)) {
    counts.push(Number(match[2]));
  }
  if (counts.length !== 66) {
    throw new Error(`legacy/books.js : 66 livres attendus, ${counts.length} trouvés`);
  }
  return counts;
}

/** Liste des tâches { book, chapter } dans l'ordre. */
function buildJobs(counts) {
  const jobs = [];
  counts.forEach((n, index) => {
    for (let chapter = 1; chapter <= n; chapter += 1) {
      jobs.push({ book: index + 1, chapter });
    }
  });
  return jobs;
}

function loadProgress() {
  if (!existsSync(PROGRESS_FILE)) return {};
  return JSON.parse(readFileSync(PROGRESS_FILE, "utf8"));
}

function saveProgress(progress) {
  writeFileSync(PROGRESS_FILE, JSON.stringify(progress));
}

/** Une requête HEAD. Renvoie la taille, ou lève une erreur décrivant l'anomalie. */
async function headOnce(url) {
  const response = await globalThis.fetch(url, {
    method: "HEAD",
    redirect: "follow",
    signal: globalThis.AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status !== 200) {
    throw new Error(`HTTP ${response.status}`);
  }
  const type = response.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("audio/mpeg")) {
    throw new Error(`content-type inattendu : « ${type} »`);
  }
  const raw = response.headers.get("content-length");
  if (raw === null || !/^\d+$/.test(raw)) {
    throw new Error(`content-length absent ou invalide : « ${raw} »`);
  }
  const size = Number(raw);
  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new Error(`taille non positive : ${raw}`);
  }
  return size;
}

/** Trois essais avec attente croissante. Renvoie { size } ou { error }. */
async function measure(job) {
  const url = `${BASE_URL}/${job.book}/${job.chapter}.mp3`;
  let lastError = "";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      return { size: await headOnce(url) };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (attempt < ATTEMPTS) {
      await sleep(BACKOFF_MS[attempt - 1] ?? 6_000);
    }
  }
  return { error: `${url} : ${lastError}` };
}

async function main() {
  const counts = readChapterCounts();
  const jobs = buildJobs(counts);
  const progress = loadProgress();
  const todo = jobs.filter((job) => progress[`${job.book}/${job.chapter}`] === undefined);
  console.log(`${jobs.length} chapitres, ${jobs.length - todo.length} déjà mesurés, ${todo.length} à faire.`);

  const anomalies = [];
  let done = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < todo.length) {
      const job = todo[cursor];
      cursor += 1;
      const result = await measure(job);
      const key = `${job.book}/${job.chapter}`;
      if (result.size !== undefined) {
        progress[key] = result.size;
        saveProgress(progress);
      } else {
        anomalies.push(result.error);
      }
      done += 1;
      if (done % 50 === 0 || done === todo.length) {
        console.log(`progression : ${done}/${todo.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  if (anomalies.length > 0) {
    console.error(`\n${anomalies.length} anomalie(s), src/data/sizes.json non écrit :`);
    for (const line of anomalies) console.error(`  - ${line}`);
    console.error(`Relancer le script pour reprendre (progression : ${PROGRESS_FILE}).`);
    process.exitCode = 1;
    return;
  }

  // Vérification finale : chaque chapitre a une taille entière > 0.
  const lines = [];
  for (let book = 1; book <= 66; book += 1) {
    const sizes = [];
    for (let chapter = 1; chapter <= counts[book - 1]; chapter += 1) {
      const size = progress[`${book}/${chapter}`];
      if (!Number.isSafeInteger(size) || size <= 0) {
        throw new Error(`taille manquante ou invalide pour ${book}/${chapter}`);
      }
      sizes.push(size);
    }
    lines.push(`  "${book}": [${sizes.join(", ")}]`);
  }
  mkdirSync(dirname(OUTPUT_FILE), { recursive: true });
  writeFileSync(OUTPUT_FILE, `{\n${lines.join(",\n")}\n}\n`);
  if (existsSync(PROGRESS_FILE)) unlinkSync(PROGRESS_FILE);
  console.log(`src/data/sizes.json écrit : ${jobs.length} tailles.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
