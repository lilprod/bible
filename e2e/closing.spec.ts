import { audio, box, chapter, expect, fullPlayer, miniPlayer, openPlayer, playing, press, tab, test } from "./support/app";

test.beforeEach(async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 2"));
  await playing(page);
});

test("Arrêter l'écoute : son coupé, barre retirée, reprise au même endroit", async ({ page }) => {
  const player = await openPlayer(page);
  await player.getByRole("slider").fill("60");
  await playing(page, "", 60);
  await press(player.getByRole("button", { name: "Arrêter l’écoute" }));
  await expect(fullPlayer(page)).toBeHidden();
  await expect(miniPlayer(page)).toHaveCount(0);
  expect(await audio(page)).toMatchObject({ paused: true });
  await expect(page).toHaveURL(/#livre\/8$/);
  await expect(page.locator("#contenu")).toBeFocused();

  // La barre reste fermée à la réouverture, et la position est gardée.
  await page.reload();
  await expect(chapter(page, "Ruth 2")).toBeVisible();
  await expect(miniPlayer(page)).toHaveCount(0);
  await press(tab(page, "Écouter"));
  await press(page.getByRole("button", { name: "Reprendre", exact: true }));
  await playing(page, "", 60);
  await expect(miniPlayer(page)).toContainText("Ruth 2");
});

test("la croix paraît en pause seulement, sans déplacer le bouton de lecture", async ({ page }) => {
  const bar = miniPlayer(page);
  const close = bar.getByRole("button", { name: "Fermer la lecture" });
  await expect(close).toBeHidden();
  const before = await box(bar.getByRole("button", { name: "Pause" }));
  await press(bar.getByRole("button", { name: "Pause" }));
  await expect(close).toBeVisible();
  expect((await box(bar.getByRole("button", { name: "Lire" }))).x).toBe(before.x);
  await press(close);
  await expect(bar).toHaveCount(0);
  await expect(page.locator("#contenu")).toBeFocused();
  // Toucher un chapitre ramène la barre.
  await press(chapter(page, "Ruth 3"));
  await playing(page);
  await expect(bar).toContainText("Ruth 3");
});
