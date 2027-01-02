import { expect, fullPlayer, miniPlayer, openPlayer, playing, press, tab, test } from "./support/app";

/** Vrai quand toutes les images visibles sont arrivées. */
const loaded = () => [...document.images].filter((i) => i.checkVisibility() && i.loading === "eager").every((i) => i.complete && i.naturalWidth > 0);

test("un récit se lance depuis l'accueil, avec son image jusque sur l'écran verrouillé", async ({ page }) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Le bon Samaritain .*Écouter$/ }));
  await playing(page);
  await expect(miniPlayer(page)).toContainText("Luc 10");
  const artwork = await page.evaluate(() => navigator.mediaSession.metadata?.artwork.map((image) => new URL(image.src).pathname));
  expect(artwork).toEqual(["/images/59-m.webp", "/images/59-l.webp"]);
  await openPlayer(page);
  const player = fullPlayer(page);
  await expect(player.getByText(/^Image : Le Bon Samaritain, Domenico Fetti/)).toBeAttached();
  await press(player.getByRole("button", { name: "Voir les chapitres" }));
  await expect(player).toBeHidden();
  await expect(page).toHaveTitle("Luc · Bible audio");
});

test("les filtres trient l'accueil, et l'onglet les remet à zéro", async ({ page }) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: "Ancien Testament", exact: true }));
  await expect(page.getByRole("heading", { name: "Pentateuque" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lettres de Paul" })).toHaveCount(0);
  await press(page.getByRole("button", { name: /^Genèse/ }));
  await expect(page).toHaveTitle("Genèse · Bible audio");
  await page.goBack();
  await expect(page.getByRole("button", { name: "Ancien Testament", exact: true })).toHaveAttribute("aria-pressed", "true");
  await press(tab(page, "Bibliothèque"));
  await press(tab(page, "Accueil"));
  await expect(page.getByRole("button", { name: "Tout", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("recherche : un groupe, puis un livre, et retour", async ({ page }) => {
  await page.goto("/#recherche");
  await press(page.getByRole("button", { name: "Livres poétiques" }));
  await press(page.getByRole("button", { name: /^Job/ }));
  await expect(page).toHaveTitle("Job · Bible audio");
  await page.goBack();
  await expect(page).toHaveTitle("Livres poétiques · Bible audio");
  await press(page.locator("#contenu").getByRole("button", { name: "Recherche" }));
  await expect(page.getByRole("heading", { name: "Parcourir la Bible" })).toBeVisible();
  await page.getByRole("searchbox").fill("déluge");
  await expect(page.getByRole("button", { name: /^Noé et le déluge .*Écouter$/ })).toBeVisible();
});

test("les images restent visibles sans connexion", async ({ page, mp3 }) => {
  await page.goto("/");
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await mp3.setOffline(true);
  await page.goto("/#livre/27");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Daniel" })).toBeVisible();
  // La grande image n'a jamais été vue : la moyenne, gardée sur l'appareil, la remplace.
  await expect(page.locator("header img")).toHaveAttribute("src", "/images/27-m.webp");
  await page.waitForFunction(loaded);
});

test("sombre par défaut, et le thème choisi est gardé", async ({ page }) => {
  await page.goto("/");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe("rgb(18, 18, 18)");
  await page.goto("/#preferences");
  await press(page.getByRole("button", { name: /^Modifier.*apparence/i }));
  await page.getByRole("dialog", { name: "Apparence" }).getByText("Clair", { exact: true }).click();
  await page.reload();
  expect(await background()).toBe("rgb(255, 255, 255)");
});

test("l'image d'ouverture touche les deux bords du téléphone, quelle que soit sa hauteur", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "sur grand écran, l'image est à côté du texte");
  for (const [width, height] of [[320, 568], [390, 664], [402, 874], [440, 760]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "La Bible à écouter" })).toBeVisible();
    const box = await page.locator('main img[src*="33-l"]').boundingBox();
    expect([box?.x, box?.width], `${width} × ${height}`).toEqual([0, width]);
  }
});
