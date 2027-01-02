import { expect, fullPlayer, playing, press, test } from "./support/app";

test("verset du jour : on le partage, on l'ouvre dans son chapitre", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 2, 12));
  await page.goto("/");
  const daily = page.locator("section").filter({ has: page.getByRole("heading", { name: "Le verset du jour" }) });
  await press(daily.getByRole("button", { name: "Partager" }));
  await expect(page.getByRole("img", { name: /^Image avec le texte de / })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(daily.getByRole("button", { name: "Partager", exact: true })).toBeFocused();
  const verse = daily.getByRole("button").first();
  const words = (await verse.locator("span").first().innerText()).slice(0, 25);
  await press(verse);
  const reader = page.getByRole("dialog", { name: /^Texte de / });
  const chosen = reader.getByRole("button", { pressed: true }).first();
  await expect(chosen).toContainText(words);
  await expect(chosen).toBeInViewport();
});

test("versets par thème : la recherche y mène, et un verset lance son chapitre", async ({ page }) => {
  await page.goto("/#recherche");
  await page.getByRole("searchbox").fill("amour");
  await press(page.getByRole("button", { name: "Amour", exact: true }));
  await expect(page).toHaveTitle("Amour · Bible audio");
  await expect(page.getByRole("button", { name: /^Car Dieu a tant aimé le monde.*Jean 3:16$/ })).toBeVisible();
  await press(page.getByRole("button", { name: "Écouter Jean 3", exact: true }));
  await playing(page);
  await expect(fullPlayer(page)).toBeHidden();
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("amour");
});
