import { audit, layout } from "./support/audit";
import { audio, expect, playing, press, test } from "./support/app";

const PAGE = "/presentation/";

test("présentation : la frise ouvre un livre, et son premier chapitre s'écoute", async ({ page }) => {
  await page.goto(PAGE);
  const slider = page.getByRole("slider", { name: "Livre de la Bible" });
  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  await playing(page, "http://127.0.0.1:4199/1/1.mp3");
  await press(page.getByRole("button", { name: "Pause" }));
  expect((await audio(page))?.paused).toBe(true);
  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  await playing(page);

  // Pendant l'écoute, changer de livre change le son.
  await slider.focus();
  await page.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Apocalypse, livre 66 sur 66");
  await expect(page.getByRole("heading", { name: "Apocalypse" })).toBeVisible();
  await playing(page, "http://127.0.0.1:4199/66/1.mp3");
  await expect(page.locator("#tableau")).toHaveAttribute("src", /\/images\/66-m\.webp$/);
});

test("présentation : sans connexion, l'écoute dit pourquoi elle échoue", async ({ page, mp3 }) => {
  await page.goto(PAGE);
  await mp3.setOffline(true);
  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  await expect(page.getByRole("status")).toContainText("Vérifiez votre connexion");
  await expect(page.getByRole("button", { name: "Écouter Genèse 1" })).toBeVisible();
});

test("présentation : ouvre l'application, et reste visible une fois l'application installée", async ({ page }) => {
  await page.goto(PAGE);
  await press(page.getByRole("link", { name: "Ouvrir l’application" }).first());
  await expect(page).toHaveTitle("Accueil · Bible audio");
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await page.goto(PAGE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("même sans réseau");
  await press(page.getByRole("link", { name: /Jonas et le grand poisson/ }));
  await expect(page).toHaveTitle("Jonas · Bible audio");
});

test("présentation : le menu mène aux parties, et la barre reste en haut", async ({ page }) => {
  await page.goto(PAGE);
  const menu = page.getByRole("button", { name: "Menu" });
  const links = page.getByRole("navigation", { name: "Sommaire" });
  const small = await menu.isVisible();
  if (small) {
    await expect(links).toBeHidden();
    await press(menu);
    await layout(page, "présentation, menu ouvert");
    await page.keyboard.press("Escape");
    await expect(links).toBeHidden();
    await expect(menu).toBeFocused();
  }
  for (const [link, title] of [["Installer", /^Installez-la/], ["Contact", "Développé par"], ["Récits", "Des récits pour commencer"], ["Questions", "Bon à savoir"]] as const) {
    if (small) await press(menu);
    await press(links.getByRole("link", { name: link }));
    if (small) await expect(links).toBeHidden();
    const heading = page.getByRole("heading", { name: title });
    // Sous la barre, et dans la moitié haute de l'écran, sauf si la page s'arrête avant.
    await expect(heading).toBeInViewport({ ratio: 1 });
    const bar = await page.locator(".bar").boundingBox();
    await expect.poll(async () => (await heading.boundingBox())?.y ?? 0).toBeGreaterThan((bar?.y ?? 0) + (bar?.height ?? 0));
    await expect(page.getByRole("link", { name: "Ouvrir l’application" }).first()).toBeInViewport();
  }
});

test("présentation : axe, cibles et largeur", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(PAGE);
  await audit(page, "présentation");
  await page.setViewportSize({ width: 320, height: 640 });
  await layout(page, "présentation à 320 px");
});
