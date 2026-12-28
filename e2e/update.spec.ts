import { chapter, expect, miniPlayer, openPlayer, playing, press, removeButton, test } from "./support/app";
import { copySite } from "./support/site";

let site: Awaited<ReturnType<typeof copySite>>;
test.beforeEach(async () => {
  site = await copySite();
});
test.afterEach(() => site.close());

test("la mise à jour garde les MP3, les favoris et la position", async ({ page, mp3 }) => {
  await page.goto(site.url);
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await page.goto(`${site.url}#livre/8`);
  await press(page.getByRole("button", { name: /^Télécharger,/ }));
  await expect(removeButton(page, "Ruth")).toBeVisible();
  await press(chapter(page, "Ruth 3"));
  await playing(page, "stockage");
  const player = await openPlayer(page);
  await press(player.getByRole("button", { name: "Favori" }));
  await press(player.getByRole("button", { name: "Avancer de 15 secondes" }));

  await site.release();
  await page.goto(`${site.url}#ecouter`);
  await page.reload();
  const notice = page.getByText("Nouvelle version disponible.");
  await expect(notice).toBeVisible();

  // Jamais pendant l'écoute.
  await press(page.getByRole("button", { name: "Reprendre", exact: true }));
  await playing(page, "stockage", 14);
  const update = page.getByRole("button", { name: "Mettre à jour" });
  await expect(update).toBeDisabled();
  await press(miniPlayer(page).getByRole("button", { name: "Pause" }).first());
  await Promise.all([page.waitForEvent("load"), press(update)]);

  await expect(page.locator('meta[name="version-test"]')).toHaveCount(1);
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ruth 3", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ruth 3 .*Écouter$/ })).toBeVisible();
  await press(page.getByRole("button", { name: "Reprendre", exact: true }));
  await playing(page, "stockage", 14);
  expect(mp3.downloads).toHaveLength(4);
});
