import type { Page } from "@playwright/test";
import { appCached, audio, expect, fullPlayer, openPlayer, playing, press, test } from "./support/app";

declare global {
  interface Window {
    __shared?: { name: string; type: string; size: number }[];
  }
}

async function readRuth(page: Page) {
  await page.goto("/#livre/8");
  await press(page.getByRole("button", { name: /^Ruth 1,/ }));
  await playing(page);
  const player = (await fullPlayer(page).isVisible()) ? fullPlayer(page) : await openPlayer(page);
  await expect(player.getByRole("listitem").filter({ hasText: "Du temps des juges" })).toBeVisible();
  await press(player.getByRole("button", { name: "Agrandir le texte" }));
  return page.getByRole("dialog", { name: "Texte de Ruth 1" });
}

test("texte : lu en grand, il suit le chapitre écouté", async ({ page }) => {
  const reader = await readRuth(page);
  await expect(reader.getByRole("button", { name: /^22 Ainsi revinrent/ })).toBeAttached();
  await press(reader.getByRole("button", { name: /^1 / }));
  await press(reader.getByRole("button", { name: "Annuler le choix" }));
  await press(reader.getByRole("button", { name: "Chapitre suivant" }));
  await expect(page.getByRole("dialog", { name: "Texte de Ruth 2" }).getByRole("button", { name: /^1 Naomi avait un parent/ })).toBeVisible();
  await page.goBack();
  await expect(fullPlayer(page)).toBeHidden();
});

test("partage : des versets qui se suivent deviennent une image", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = (data) => {
      window.__shared = data?.files?.map(({ name, type, size }) => ({ name, type, size })) ?? [];
      return Promise.resolve();
    };
  });
  const reader = await readRuth(page);
  await press(reader.getByRole("button", { name: /^16 / }));
  await press(reader.getByRole("button", { name: /^17 / }));
  await press(reader.getByRole("button", { name: "Partager Ruth 1:16-17" }));
  const sheet = page.getByRole("dialog", { name: "Partager Ruth 1:16-17" });
  const image = sheet.getByRole("img");
  await expect(image).toBeVisible();
  const first = await image.getAttribute("src");
  await press(sheet.getByRole("button", { name: "Couleur" }));
  await expect(image).not.toHaveAttribute("src", first ?? "");
  expect(await image.evaluate((node: HTMLImageElement) => [node.naturalWidth, node.naturalHeight])).toEqual([1080, 1350]);
  await press(sheet.getByRole("button", { name: "Partager l’image" }));
  await expect(sheet).toBeHidden();
  const shared = await page.evaluate(() => window.__shared);
  expect(shared).toMatchObject([{ name: "Ruth-1-16-17.png", type: "image/png" }]);
  expect(shared?.[0]?.size).toBeGreaterThan(20_000);
});

test("partage : sans panneau de partage, l'image s'enregistre et le texte se copie", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
  const reader = await readRuth(page);
  await press(reader.getByRole("button", { name: /^16 / }));
  await press(reader.getByRole("button", { name: "Partager Ruth 1:16" }));
  const saved = page.waitForEvent("download");
  await press(page.getByRole("button", { name: "Enregistrer l’image" }));
  expect((await saved).suggestedFilename()).toBe("Ruth-1-16.png");
  await press(page.getByRole("button", { name: "Copier le texte" }));
  await expect(page.getByText("Texte copié.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Ruth répondit.*\nRuth 1:16, Louis Segond 1910$/);
});

test("texte : lisible sans connexion, même pour un livre non téléchargé", async ({ page, mp3 }) => {
  await page.goto("/");
  await appCached(page);
  await page.reload();
  await mp3.setOffline(true);
  const found = await page.evaluate(async () => {
    const response = await fetch("/texte/8.json");
    return ((await response.json()) as [number, string][][])[0]?.[0]?.[1];
  });
  expect(found).toMatch(/^Du temps des juges/);
});

test("surlignage : il reste après réouverture, et ramène au verset", async ({ page }) => {
  const reader = await readRuth(page);
  await press(reader.getByRole("button", { name: /^16 / }));
  await press(reader.getByRole("button", { name: /^17 / }));
  await press(reader.getByRole("button", { name: "Surligner", exact: true }));
  await expect(reader.getByRole("button", { name: /^16 / })).toBeFocused();
  await expect(reader.getByRole("button", { name: /, surligné$/ })).toHaveCount(2);
  await page.goto("/#favoris");
  await page.reload();
  await press(page.getByRole("button", { name: /^Ruth répondit.*Ruth 1:16-17$/ }));
  await expect(reader.getByRole("button", { name: /^16 / })).toBeInViewport();
  await expect(reader.getByRole("button", { name: /^16 / })).toHaveAttribute("aria-pressed", "true");
  await press(reader.getByRole("button", { name: "Ne plus surligner" }));
  await expect(reader.getByRole("button", { name: /, surligné$/ })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Aucun favori" })).toBeVisible();
});

test("réglages de lecture : la taille et le fond se gardent", async ({ page }) => {
  const reader = await readRuth(page);
  const verse = reader.getByRole("button", { name: /^1 / });
  const look = () => verse.evaluate((node) => [getComputedStyle(node).fontSize, getComputedStyle(node).color]);
  expect(await look()).toEqual(["22px", "rgb(255, 255, 255)"]);
  await press(reader.getByRole("button", { name: "Réglages de lecture" }));
  const settings = page.getByRole("dialog", { name: "Réglages de lecture" });
  await settings.getByRole("radio", { name: "Très grand" }).check();
  await settings.getByRole("radio", { name: "Clair" }).check();
  await press(settings.getByRole("button", { name: "Fermer" }));
  expect(await look()).toEqual(["36px", "rgb(0, 0, 0)"]);
  await page.reload();
  await expect(fullPlayer(page)).toBeVisible();
  await press(fullPlayer(page).getByRole("button", { name: "Agrandir le texte" }));
  expect(await look()).toEqual(["36px", "rgb(0, 0, 0)"]);
});

test("choix du chapitre : on change de livre sans quitter le texte, et la pause reste", async ({ page }) => {
  const reader = await readRuth(page);
  await press(reader.getByRole("button", { name: "Pause" }));
  await press(reader.getByRole("button", { name: /^Ruth 1 .*changer de chapitre/ }));
  const picker = page.getByRole("dialog", { name: "Choisir un chapitre" });
  await expect(picker.getByRole("button", { name: "Ruth 1", exact: true })).toHaveAttribute("aria-current", "true");
  await picker.getByRole("combobox", { name: "Livre" }).selectOption("Psaumes");
  await press(picker.getByRole("button", { name: "Psaumes 23", exact: true }));
  const psalm = page.getByRole("dialog", { name: "Texte de Psaumes 23" });
  await expect(psalm.getByRole("button", { name: /L’Éternel est mon berger/ })).toBeVisible();
  await expect(picker).toBeHidden();
  await expect(psalm.getByRole("button", { name: "Lire", exact: true })).toBeVisible();
  expect((await audio(page))?.paused).toBe(true);
});
