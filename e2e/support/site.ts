/** Petit serveur d'une copie du build, qu'un test peut modifier sans gêner les autres. */
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";

const TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

export async function copySite() {
  const root = await mkdtemp(join(tmpdir(), "bible-audio-e2e-"));
  await cp("dist-e2e", root, { recursive: true });
  const server = createServer((request, response) => {
    const path = normalize(new URL(request.url ?? "/", "http://x").pathname);
    const file = join(root, path === "/" ? "index.html" : path);
    readFile(file).then(
      (body) => {
        response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "", "cache-control": "no-cache" });
        response.end(body);
      },
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));

  const edit = async (name: string, change: (text: string) => string) => {
    const file = join(root, name);
    await writeFile(file, change(await readFile(file, "utf8")));
  };

  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    /** Publie une nouvelle version : nouvelle page, donc nouveau service worker. */
    async release(): Promise<void> {
      await edit("index.html", (html) => html.replace("<head>", '<head><meta name="version-test" content="2">'));
      await edit("sw.js", (code) => code.replace(/(url:"index\.html",revision:")[^"]*/, "$1version-2"));
    },
    async close(): Promise<void> {
      server.closeAllConnections();
      server.close();
      await rm(root, { recursive: true, force: true });
    },
  };
}
