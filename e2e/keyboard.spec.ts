import type { Page } from "@playwright/test";
import { chapter, expect, fullPlayer, miniPlayer, playing, removeButton, test } from "./support/app";

/** Avance avec Tab jusqu'à l'élément voulu, et vérifie que le focus s'y voit. */
async function tabTo(page: Page, target: ReturnType<Page["locator"]>, key = "Tab"): Promise<void> {
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press(key);
    if (await target.evaluateAll((nodes) => nodes.includes(document.activeElement as HTMLElement))) {
      const outline = await target.evaluate((e) => getComputedStyle(e).outlineStyle);
      if ((await target.getAttribute("type")) !== "range") expect(outline).not.toBe("none");
      return;
    }
  }
  throw new Error(`Inaccessible au clavier : ${target}`);
}

test("parcours clé au clavier seul", async ({ page }) => {
  await page.goto("/");
  // Sans page affichée, Tab ne mènerait nulle part.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Aller au contenu" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#contenu")).toBeFocused();

  await tabTo(page, page.getByRole("button", { name: "Choisir un livre" }));
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByRole("slider", { name: "Parcourir les livres" }));
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowRight");
  await tabTo(page, page.getByRole("button", { name: "Ouvrir Ruth" }), "Shift+Tab");
  await page.keyboard.press("Enter");

  await tabTo(page, page.getByRole("button", { name: /^Télécharger,/ }));
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Disponible hors ligne, /)).toBeVisible();
  // Le bouton a disparu : le focus reste au même endroit.
  await expect(removeButton(page, "Ruth")).toBeFocused();

  await tabTo(page, chapter(page, "Ruth 2"));
  await page.keyboard.press("Enter");
  await playing(page, "stockage");
  await tabTo(page, miniPlayer(page).getByRole("button", { name: /Ouvrir le lecteur/ }));
  await page.keyboard.press("Enter");
  const player = fullPlayer(page);
  await expect(player).toBeVisible();

  await tabTo(page, player.getByRole("button", { name: /^Vitesse/ }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Vitesse de lecture" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(player.getByRole("button", { name: /^Vitesse/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(player).toBeHidden();
  await expect(miniPlayer(page).getByRole("button", { name: /Ouvrir le lecteur/ })).toBeFocused();
  await expect(page).toHaveURL(/#livre\/8$/);

  await tabTo(page, removeButton(page, "Ruth"), "Shift+Tab");
  await page.keyboard.press("Enter");
  const confirm = page.getByRole("dialog", { name: "Supprimer Ruth de cet appareil ?" });
  await expect(confirm.getByRole("button", { name: "Annuler" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(removeButton(page, "Ruth")).toBeFocused();
});
