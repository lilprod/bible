/** Faux hébergement : des MP3 silencieux, à la taille exacte du catalogue, avec Range et CORS. */
import { readFileSync } from "node:fs";
import type { BrowserContext, Route } from "@playwright/test";

const SIZES = JSON.parse(readFileSync(new URL("../../src/data/sizes.json", import.meta.url), "utf8")) as Record<
  string,
  number[]
>;

/** Trame MPEG-1 couche III, 32 kbit/s, 32 kHz, mono : 144 octets, 36 ms. Contenu nul, donc muet. */
const FRAME = Buffer.alloc(144);
FRAME.set([0xff, 0xfb, 0x18, 0xc4]);

function silence(size: number): Buffer {
  const file = Buffer.alloc(size);
  for (let at = 0; at + FRAME.length <= size; at += FRAME.length) FRAME.copy(file, at);
  return file;
}

export class Mp3Host {
  /** Clés « livre/chapitre » demandées par la file de téléchargement, dans l'ordre. */
  readonly downloads: string[] = [];
  /** Vrai : la requête de téléchargement reste sans réponse. */
  hold: (key: string) => boolean = () => false;
  #context: BrowserContext;
  #offline = false;

  /** Requêtes laissées sans réponse : à couper avant la fermeture, sinon elles partent vraiment. */
  #held: Route[] = [];

  constructor(context: BrowserContext) {
    this.#context = context;
  }

  async install(): Promise<void> {
    await this.#context.route("http://127.0.0.1:4199/**", (route) => this.#serve(route));
  }

  async dispose(): Promise<void> {
    for (const route of this.#held) await route.abort().catch(() => {});
  }

  /** Coupe le réseau de la page et du faux hébergement. */
  async setOffline(offline: boolean): Promise<void> {
    this.#offline = offline;
    await this.#context.setOffline(offline);
  }

  async #serve(route: Route): Promise<void> {
    const request = route.request();
    const [, book = "", chapter = ""] = /\/(\d+)\/(\d+)\.mp3$/.exec(request.url()) ?? [];
    const key = `${book}/${chapter}`;
    const download = request.resourceType() === "fetch";
    if (download) this.downloads.push(key);
    if (this.#offline) return route.abort("internetdisconnected");
    if (download && this.hold(key)) return void this.#held.push(route);

    const size = SIZES[book]?.[Number(chapter) - 1];
    if (size === undefined) return route.fulfill({ status: 404 });
    const file = silence(size);
    const headers: Record<string, string> = {
      "access-control-allow-origin": "*",
      "accept-ranges": "bytes",
      "content-type": "audio/mpeg",
    };
    const range = /^bytes=(\d+)-(\d*)$/.exec((await request.headerValue("range")) ?? "");
    if (!range) return route.fulfill({ status: 200, headers, body: file });
    const start = Number(range[1]);
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    headers["content-range"] = `bytes ${start}-${end}/${size}`;
    return route.fulfill({ status: 206, headers, body: file.subarray(start, end + 1) });
  }
}
