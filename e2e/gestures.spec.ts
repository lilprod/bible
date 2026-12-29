import type { Page } from "@playwright/test";
import { box, chapter, expect, fullPlayer, miniPlayer, openPlayer, playing, press, tab, test } from "./support/app";

/** Vrai geste du doigt, vu par le navigateur comme un toucher. */
async function swipe(page: Page, from: { x: number; y: number }, by: { x?: number; y?: number }, ms = 300): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  // Un geste vif tient en peu d'images.
  const steps = ms < 100 ? 3 : 10;
  const at = (i: number) => [{ x: from.x + ((by.x ?? 0) * i) / steps, y: from.y + ((by.y ?? 0) * i) / steps }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(ms / steps);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i) });
  }
  if (ms >= 300) await page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.describe("glisser vers le bas pour fermer", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "geste tactile");
    await page.goto("/#livre/8");
    await press(chapter(page, "Ruth 1"));
    await playing(page);
  });

  test("le lecteur se ferme, le son continue, et il se rouvre", async ({ page }) => {
    const player = await openPlayer(page);
    await page.waitForTimeout(400);
    await swipe(page, { x: 200, y: 200 }, { y: 400 });
    await expect(player).toBeHidden();
    await playing(page);
    await expect(page).toHaveURL(/#livre\/8$/);
    await openPlayer(page);
    await expect.poll(async () => (await box(player)).y).toBe(0);
  });

  test("un geste court revient en place, un geste vif ferme", async ({ page }) => {
    const player = await openPlayer(page);
    await page.waitForTimeout(400);
    await swipe(page, { x: 200, y: 200 }, { y: 90 });
    await expect.poll(async () => (await box(player)).y).toBe(0);
    await expect(player).toBeVisible();
    await swipe(page, { x: 200, y: 200 }, { y: 150 }, 80);
    await expect(player).toBeHidden();
  });

  test("ni le curseur ni un geste de côté ne ferment le lecteur", async ({ page }) => {
    const player = await openPlayer(page);
    await page.waitForTimeout(400);
    const slider = await box(player.getByRole("slider"));
    await swipe(page, { x: slider.x + 100, y: slider.y + slider.height / 2 }, { x: 60, y: 200 });
    await swipe(page, { x: 100, y: 200 }, { x: 200, y: 100 });
    await expect.poll(async () => (await box(player)).y).toBe(0);
    await expect(player).toBeVisible();
  });

  test("une feuille se ferme seule, sans fermer le lecteur dessous", async ({ page }) => {
    const player = await openPlayer(page);
    await press(player.getByRole("button", { name: /^Vitesse/ }));
    const sheet = page.getByRole("dialog", { name: "Vitesse de lecture" });
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400);
    const { y } = await box(sheet);
    await swipe(page, { x: 200, y: y + 20 }, { y: 300 });
    await expect(sheet).toBeHidden();
    await expect(player).toBeVisible();
    await press(player.getByRole("button", { name: /^Vitesse/ }));
    await expect.poll(async () => Math.round((await box(sheet)).y)).toBe(Math.round(y));
  });
});

test("téléphone couché : toutes les commandes du lecteur sont visibles", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "téléphone");
  await page.goto("/#livre/52");
  await press(chapter(page, "1 Thessaloniciens 5"));
  await playing(page);
  await openPlayer(page);
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [844, 390],
    [932, 430],
  ] as const) {
    await page.setViewportSize({ width, height });
    const player = fullPlayer(page);
    for (const name of ["Réduire le lecteur", "Pause", "Chapitre suivant", /^Vitesse/, /^Minuterie/, "Arrêter l’écoute"]) {
      await expect(player.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
    }
    await expect(player.getByRole("switch")).toBeInViewport({ ratio: 1 });
  }
});

test("recherche : « jean 3 » se lance d'un geste, et un livre s'ouvre", async ({ page }) => {
  await page.goto("/#recherche");
  const field = page.getByRole("searchbox", { name: "Un livre, un chapitre, un récit" });
  await field.fill("jean 3");
  await expect(page.getByRole("status").filter({ hasText: "4 livres" })).toBeVisible();
  await press(page.getByRole("button", { name: /^Jean 3 .*Écouter$/ }));
  await playing(page);
  await expect(miniPlayer(page)).toContainText("Jean 3");

  // Un livre ouvert puis Retour : la recherche est toujours là. L'onglet rouvre tout.
  await field.fill("ephe");
  await press(page.getByRole("button", { name: /^Ephésiens/ }));
  await expect(page.getByRole("heading", { name: "Ephésiens" })).toBeVisible();
  await page.goBack();
  await expect(field).toHaveValue("ephe");
  await field.fill("zzz");
  await expect(page.getByText("Rien ne correspond à « zzz ».")).toBeVisible();
  await press(page.getByRole("button", { name: "Effacer la recherche" }));
  await expect(field).toBeFocused();
  await expect(page.getByRole("heading", { name: "Parcourir la Bible" })).toBeVisible();
  await field.fill("ruth");
  await press(tab(page, "Accueil"));
  await press(tab(page, "Recherche"));
  await expect(field).toHaveValue("");
});

test("livre long : accès direct aux chapitres", async ({ page }) => {
  await page.goto("/#livre/8");
  await expect(page.getByRole("group", { name: "Aller directement à un chapitre" })).toHaveCount(0);
  await page.goto("/#livre/19");
  await press(page.getByRole("button", { name: "Chapitres 101 à 150" }));
  await expect(chapter(page, "Psaumes 101")).toBeFocused();
  await expect(chapter(page, "Psaumes 101")).toBeInViewport({ ratio: 1 });
  await press(chapter(page, "Psaumes 119"));
  await playing(page);
  await press(page.getByRole("button", { name: "En cours, 119" }));
  await expect(chapter(page, "Psaumes 119")).toBeFocused();
});
