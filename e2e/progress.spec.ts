import { audio, chapter, expect, finishChapter, openPlayer, playing, press, test } from "./support/app";

const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null") as unknown;

test("un marque-page relance à l'instant gardé, même après rechargement", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 2"));
  await playing(page);
  const player = await openPlayer(page);
  await press(player.getByRole("button", { name: "Avancer de 15 secondes" }));
  await expect.poll(async () => (await audio(page))?.time ?? 0).toBeGreaterThan(14);
  await press(player.getByRole("button", { name: "Marquer" }));
  await page.getByRole("textbox", { name: "Note, si vous voulez" }).fill("Boaz");
  await page.keyboard.press("Enter");
  await expect(player).toBeVisible();

  await page.goto("/#livre/64");
  await press(chapter(page, "3 Jean 1"));
  await playing(page);
  await page.goto("/#ecouter");
  await page.reload();
  await press(page.getByRole("button", { name: /^Boaz/ }));
  await playing(page, "http://127.0.0.1:4199/8/2.mp3", 14);
});

test("un chapitre est écouté à la fin du son, pas après un saut", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 1"));
  await playing(page);
  await page.evaluate(finishChapter); // Saute à la fin.
  await playing(page, "http://127.0.0.1:4199/8/2.mp3");
  await expect(chapter(page, "Ruth 1")).not.toHaveAccessibleName(/écouté/);
});

test("le plan avance quand la portion est écoutée", async ({ page }) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: /Choisir un plan/ }));
  await press(page.getByRole("button", { name: /Les Psaumes en 30 jours/ }));
  await expect(page.getByText("Les Psaumes en 30 jours, jour 1 sur 30")).toBeVisible();
  await page.goto("/#livre/19");
  await press(page.getByRole("button", { name: "Tout marquer comme écouté" }));
  await page.goto("/#ecouter");
  await page.reload();
  await expect(page.getByText(/c’est terminé/)).toBeVisible();
  expect(await page.evaluate(stored, "bible-audio-plan")).toMatchObject({ id: "psaumes" });
});
