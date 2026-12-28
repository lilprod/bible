import { audio, chapter, expect, fullPlayer, miniPlayer, openPlayer, finishChapter, playing, press, tab, test } from "./support/app";

test("première visite : un geste lance l'écoute, puis on avance", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "La Bible à écouter" })).toBeVisible();
  await expect(miniPlayer(page)).toHaveCount(0);

  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  await expect(fullPlayer(page)).toBeVisible();
  await playing(page, "en ligne");

  const before = (await audio(page))?.time ?? 0;
  await press(fullPlayer(page).getByRole("button", { name: "Avancer de 15 secondes" }));
  await expect.poll(async () => (await audio(page))?.time ?? 0).toBeGreaterThan(before + 14);
});

test("à la fin d'un chapitre, le suivant s'enchaîne", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 1"));
  await playing(page, "en ligne");
  await page.evaluate(finishChapter);
  await playing(page, "http://127.0.0.1:4199/8/2.mp3");
  await expect(miniPlayer(page)).toContainText("Ruth 2");
});

test("minuterie « fin du chapitre » : la lecture s'arrête sans enchaîner", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 1"));
  await playing(page);
  const player = await openPlayer(page);
  await press(player.getByRole("button", { name: /^Minuterie/ }));
  await press(page.getByRole("button", { name: "À la fin du chapitre" }));
  await expect(player.getByRole("button", { name: /^Minuterie/ })).toContainText("Fin du chapitre");

  await page.evaluate(finishChapter);
  await expect(player.getByRole("button", { name: "Lire" })).toBeVisible();
  await expect(player.getByRole("heading", { name: "Ruth 1" })).toBeVisible();
  await expect(player.getByRole("button", { name: /^Minuterie/ })).toContainText("Désactivée");
  expect((await audio(page))?.paused).toBe(true);
});

test("favoris et position sont gardés après rechargement", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 3"));
  await playing(page);
  const player = await openPlayer(page);
  await press(player.getByRole("button", { name: "Favori" }));
  await press(player.getByRole("button", { name: "Avancer de 15 secondes" }));
  await press(player.getByRole("button", { name: "Pause" }));

  await page.goto("/#ecouter");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ruth 3", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ruth 3 .*Écouter$/ })).toBeVisible();
  await press(page.getByRole("button", { name: "Reprendre", exact: true }));
  await playing(page, "en ligne", 14);
});

test("un chapitre hors de portée ne remplace pas la position", async ({ page, mp3 }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 2"));
  await playing(page);
  await mp3.setOffline(true);
  // Marqué indisponible (aria-disabled), mais touchable : l'application explique pourquoi.
  await chapter(page, "Ruth 4").click({ force: true });
  await expect(page.getByRole("alert")).toContainText("Ce chapitre n’est pas sur cet appareil");
  await expect(page.getByRole("button", { name: "Réessayer" })).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bible-audio") ?? "null") as object);
  expect(stored).toMatchObject({ book: 8, chapter: 2 });

  // Le message se ferme, revient pour une nouvelle erreur, et part avec le retour du réseau.
  await press(page.getByRole("button", { name: "Fermer le message" }));
  await expect(page.getByRole("alert")).toHaveCount(0);
  await chapter(page, "Ruth 3").click({ force: true });
  await expect(page.getByRole("alert")).toBeVisible();
  await mp3.setOffline(false);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await press(page.getByRole("button", { name: "Reprendre au chapitre 3" }));
  await playing(page, "en ligne");
  await press(page.locator("#contenu").getByRole("button", { name: "Pause", exact: true }));
  await expect.poll(async () => (await audio(page))?.paused).toBe(true);
});

test("le bouton Retour ferme le lecteur, puis revient à l'écran et à sa place", async ({ page }) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  await expect(fullPlayer(page)).toBeVisible();
  await page.goBack();
  await expect(fullPlayer(page)).toBeHidden();
  await expect(page).toHaveURL(/\/(#ecouter)?$/);

  await press(tab(page, "Bibliothèque"));
  await expect(page.locator("#contenu")).toBeFocused();
  const ruth = page.getByRole("button", { name: /^Ruth/ });
  await ruth.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await press(ruth);
  await expect(page).toHaveTitle("Ruth · Bible audio");
  await page.goBack();
  await expect(page).toHaveTitle("Bibliothèque · Bible audio");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
});
