import { audio, chapter, expect, finishChapter, openPlayer, playing, press, test } from "./support/app";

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

test("sauter à la fin ne compte pas comme une écoute", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 1"));
  await playing(page);
  await page.evaluate(finishChapter);
  await playing(page, "http://127.0.0.1:4199/8/2.mp3");
  await expect(chapter(page, "Ruth 1")).not.toHaveAccessibleName(/écouté/);
});

test("un chapitre vraiment écouté est noté et fait avancer la portion du plan", async ({ page }) => {
  await page.addInitScript(() => {
    const now = Math.floor(Date.now() / 1000);
    localStorage.setItem("bible-audio-plan", JSON.stringify({ id: "bible", startedAt: now - 60 }));
    localStorage.setItem("bible-audio", JSON.stringify({ book: 19, chapter: 117, time: 0, speed: 2, auto: true, listened: true }));
  });
  await page.goto("/#livre/19");
  await press(chapter(page, "Psaumes 117"));
  await expect(chapter(page, "Psaumes 117")).toHaveAccessibleName(/écouté/, { timeout: 20_000 });
});

test("tout marquer termine le plan, même pour un livre écouté avant lui", async ({ page }) => {
  await page.goto("/#livre/19");
  await press(page.getByRole("button", { name: "Tout marquer comme écouté" }));
  await expect(page.getByRole("button", { name: "Tout marquer comme écouté" })).toHaveCount(0);
  await page.waitForTimeout(1100); // Les dates sont à la seconde : le plan doit commencer après.
  await page.goto("/#ecouter");
  await press(page.getByRole("button", { name: /Choisir un plan/ }));
  await press(page.getByRole("button", { name: /Les Psaumes en 30 jours/ }));
  await expect(page.getByText("Les Psaumes en 30 jours, jour 1 sur 30")).toBeVisible();
  await page.goto("/#livre/19");
  await press(page.getByRole("button", { name: "Tout marquer comme écouté" }));
  await page.goto("/#ecouter");
  await expect(page.getByText(/c’est terminé/)).toBeVisible();
});

test("stockage refusé : l'application le dit au lieu de promettre", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("plein", "QuotaExceededError");
    };
  });
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 1"));
  await playing(page);
  const player = await openPlayer(page);
  await press(player.getByRole("button", { name: "Marquer" }));
  await expect(page.getByRole("heading", { name: "Marque-page non enregistré" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Cet appareil refuse d’enregistrer vos changements")).toBeVisible();
});

for (const button of [/^Vitesse/, /^Minuterie/, "Marquer"]) {
  test(`Retour avec un choix ouvert (${button}) : l'application reste utilisable`, async ({ page }) => {
    await page.goto("/#livre/8");
    await press(chapter(page, "Ruth 1"));
    await playing(page);
    const player = await openPlayer(page);
    await press(player.getByRole("button", { name: button }));
    if (button === "Marquer") await page.getByRole("textbox", { name: "Note, si vous voulez" }).fill("Gardée");
    await page.goBack();
    await expect(player).toBeHidden();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await press(page.getByRole("navigation").getByRole("button", { name: /^Écouter/ }));
    if (button === "Marquer") await expect(page.getByRole("button", { name: /^Gardée/ })).toBeVisible();
    await openPlayer(page);
    await expect(page.locator("dialog[open]")).toHaveCount(1);
  });
}
