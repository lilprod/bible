import type { Page } from "@playwright/test";
import { appCached, expect, fullPlayer, openPlayer, playing, press, test } from "./support/app";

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
