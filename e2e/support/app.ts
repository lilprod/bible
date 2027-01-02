/** Base des tests : faux hébergement, accès à l'élément audio, gestes courants. */
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { installAudience } from "./audience";
import { Mp3Host } from "./mp3";

declare global {
  interface Window {
    __audio?: HTMLAudioElement;
  }
}

/** Le lecteur crée son élément par `new Audio()` : on en garde la référence. */
export function captureAudio(): void {
  const Native = window.Audio;
  window.Audio = function () {
    const element = new Native();
    window.__audio = element;
    return element;
  } as unknown as typeof Audio;
}

export const test = base.extend<{ mp3: Mp3Host; views: string[]; noCrash: undefined }>({
  /** Adresses reçues par le faux comptage. */
  views: [async ({ context }, use) => use(await installAudience(context)), { auto: true }],
  mp3: [
    async ({ context }, use) => {
      await context.addInitScript(captureAudio);
      const host = new Mp3Host(context);
      await host.install();
      await use(host);
      await host.dispose();
    },
    { auto: true },
  ],
  /** Aucune exception non rattrapée, dans aucun onglet. */
  noCrash: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on("weberror", (error) => errors.push(String(error.error())));
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const audio = (page: Page) =>
  page.evaluate(() => {
    const element = window.__audio;
    return element
      ? { time: element.currentTime, duration: element.duration, paused: element.paused, src: element.src }
      : null;
  });

/** Attend un son réel, au-delà de `after` secondes, lu en ligne ou depuis le stockage. */
export async function playing(page: Page, source: "en ligne" | "stockage" | string = "", after = 0.2): Promise<void> {
  const prefix = source === "stockage" ? "blob:" : source === "en ligne" ? "http://127.0.0.1:4199/" : source;
  await page.waitForFunction(
    ([start, min]) => {
      const element = window.__audio;
      return !!element && !element.paused && element.currentTime > min && element.src.startsWith(start);
    },
    [prefix, after] as const,
  );
}

/** Toucher sur mobile, clic sur ordinateur. */
export async function press(target: Locator): Promise<void> {
  if (test.info().project.use.hasTouch) await target.tap();
  else await target.click();
}

export const tab = (page: Page, name: "Accueil" | "Recherche" | "Bibliothèque" | "Téléchargements") =>
  page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${name}`) });

export const fullPlayer = (page: Page) => page.getByRole("dialog", { name: "Lecteur" });
export const miniPlayer = (page: Page) => page.getByRole("region", { name: "Lecteur" });
export const chapter = (page: Page, label: string) => page.getByRole("button", { name: new RegExp(`^${label},`) });
export const removeButton = (page: Page, book: string) =>
  page.getByRole("button", { name: `Supprimer ${book} de cet appareil` });
export const downloadButton = (page: Page) => page.getByRole("button", { name: /^Télécharger,/ });

export async function openPlayer(page: Page): Promise<Locator> {
  await press(miniPlayer(page).getByRole("button", { name: /Ouvrir le lecteur/ }));
  await expect(fullPlayer(page)).toBeVisible();
  return fullPlayer(page);
}

/** Livre téléchargé en entier. Ruth (8) : 4 chapitres. 3 Jean (64) : 1 chapitre. */
export async function download(page: Page, book: number): Promise<void> {
  await page.goto(`/#livre/${book}`);
  await press(downloadButton(page));
  await expect(page.getByText(/^Disponible hors ligne, /)).toBeVisible();
}

/** Le service worker doit avoir tout mis en cache avant de couper le réseau. */
export const appCached = (page: Page) => page.evaluate(async () => void (await navigator.serviceWorker.ready));

/** Amène le chapitre à sa dernière fraction de seconde. */
export function finishChapter(): void {
  const element = window.__audio;
  if (element) element.currentTime = element.duration - 0.3;
}

export async function box(target: Locator) {
  const found = await target.boundingBox();
  if (!found) throw new Error(`Invisible : ${target}`);
  return found;
}
