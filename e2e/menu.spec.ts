import { audio, chapter, expect, openPlayer, playing, press, tab, test } from "./support/app";
import { fillHistory } from "./support/history";

const menu = "Menu";

test("le menu mène aux écrans, rend le focus et suit le bouton Retour", async ({ page }) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: menu, exact: true }));
  const dialog = page.getByRole("dialog", { name: menu });
  await press(dialog.getByRole("button", { name: "Récents" }));
  await expect(dialog).toBeHidden();
  await expect(page).toHaveTitle("Récents · Bible audio");
  await expect(page.locator("#contenu")).toBeFocused();
  await press(page.locator("#contenu").getByRole("button", { name: "Accueil" }));
  await expect(page).toHaveTitle("Accueil · Bible audio");

  // Fermé sans choisir : le focus revient au bouton.
  const open = page.getByRole("button", { name: menu, exact: true });
  await press(open);
  await press(dialog.getByRole("button", { name: "Fermer le menu" }));
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  // Retour du navigateur, menu ouvert.
  await press(tab(page, "Bibliothèque"));
  await press(open);
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveTitle("Accueil · Bible audio");
});

test("Récents reprend chaque chapitre où il a été laissé", async ({ page }) => {
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 2"));
  await playing(page);
  const player = await openPlayer(page);
  await player.getByRole("slider").fill("60");
  await playing(page, "", 61);
  await press(player.getByRole("button", { name: "Réduire le lecteur" }));
  await press(chapter(page, "Ruth 4"));
  await playing(page, "http://127.0.0.1:4199/8/4.mp3");

  await page.goto("/#recents");
  await page.reload();
  const rows = page.locator("#contenu li button");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Ruth 4");
  await expect(rows.nth(1)).toContainText("Reprendre à 1:0");
  await press(rows.nth(1));
  await playing(page, "http://127.0.0.1:4199/8/2.mp3", 60);
  expect((await audio(page))?.time).toBeLessThan(75);
});

test("le temps écouté s'affiche dans les stats, et l'historique s'efface sans toucher au reste", async ({ page }) => {
  await page.addInitScript(fillHistory);
  await page.goto("/#statistiques");
  await expect(page.getByText("Aujourd’hui : 25 min")).toBeAttached();
  await expect(page.locator("dl > div", { hasText: "Jours d’écoute" }).locator("dd")).toHaveText("5");
  await expect(page.locator("dl > div", { hasText: "Livres terminés" }).locator("dd")).toHaveText("1");
  await page.goto("/#preferences");
  await press(page.getByRole("button", { name: "Effacer mon historique" }));
  await press(page.getByRole("button", { name: "Effacer", exact: true }));
  await expect(page.getByText("Votre historique est vide.")).toBeVisible();
  await page.goto("/#recents");
  await expect(page.getByRole("heading", { name: "Rien pour l’instant" })).toBeVisible();
  await page.goto("/#favoris");
  await expect(page.getByRole("button", { name: /^Ruth glane/ })).toBeVisible();
});

test("une nouveauté est signalée jusqu'à sa lecture, sauf à la première visite", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: menu, exact: true })).toBeVisible();
  await page.evaluate(fillHistory);
  await page.reload();
  await press(page.getByRole("button", { name: "Menu, une nouveauté" }));
  await press(page.getByRole("dialog").getByRole("button", { name: /^Fil d’actualités/ }));
  await expect(page.getByRole("heading", { name: "Ruth écouté en entier" })).toBeVisible();
  await press(tab(page, "Accueil"));
  await expect(page.getByRole("button", { name: menu, exact: true })).toBeVisible();
});

test("partager copie le lien quand l'appareil n'a pas de panneau de partage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: (text: string) => void (document.documentElement.dataset.copied = text) } });
  });
  await page.goto("/");
  await press(page.getByRole("button", { name: menu, exact: true }));
  await press(page.getByRole("dialog").getByRole("button", { name: "Partager l’application" }));
  await expect(page.getByText("Lien copié")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-copied", /\/presentation\/$/);
});
