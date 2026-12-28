import {
  appCached,
  audio,
  box,
  chapter,
  download,
  downloadButton,
  expect,
  fullPlayer,
  openPlayer,
  playing,
  press,
  removeButton,
  tab,
  test,
} from "./support/app";

const RUTH = ["8/1", "8/2", "8/3", "8/4"];

test("un livre téléchargé s'écoute après fermeture, réseau coupé", async ({ page, context, mp3 }) => {
  await page.goto("/");
  await appCached(page);
  await download(page, 8);
  await page.close();
  await mp3.setOffline(true);

  const reopened = await context.newPage();
  await reopened.goto("/#livre/8");
  // Une page neuve n'apprend pas toujours qu'elle est hors ligne : la bascule le lui dit.
  await context.setOffline(false);
  await context.setOffline(true);
  await expect(reopened.getByText("Vous êtes hors ligne.")).toBeVisible();
  await press(chapter(reopened, "Ruth 2"));
  await playing(reopened, "stockage");

  const player = await openPlayer(reopened);
  const before = (await audio(reopened))?.time ?? 0;
  await press(player.getByRole("button", { name: "Avancer de 15 secondes" }));
  await expect.poll(async () => (await audio(reopened))?.time ?? 0).toBeGreaterThan(before + 14);
  await press(player.getByRole("button", { name: "Chapitre suivant" }));
  await playing(reopened, "stockage");
  await expect(fullPlayer(reopened).getByRole("heading", { name: "Ruth 3" })).toBeVisible();
});

test("après une coupure, la reprise ne redemande pas les chapitres finis", async ({ page, mp3 }) => {
  mp3.hold = (key) => key === "8/3" || key === "8/4";
  await page.goto("/#livre/8");
  await press(downloadButton(page));
  await expect(chapter(page, "Ruth 2")).toHaveAccessibleName(/disponible hors ligne/);
  await expect.poll(() => mp3.downloads.length).toBe(4);

  await mp3.setOffline(true);
  await expect(page.getByText("En pause, reprise au retour de la connexion")).toBeVisible();
  mp3.hold = () => false;
  await mp3.setOffline(false);
  await expect(page.getByText(/^Disponible hors ligne, /)).toBeVisible();
  expect([...mp3.downloads].sort()).toEqual(["8/1", "8/2", "8/3", "8/3", "8/4", "8/4"]);
});

test("pause puis reprise depuis l'écran du livre", async ({ page, mp3 }) => {
  mp3.hold = () => true;
  await page.goto("/#livre/8");
  await press(downloadButton(page));
  await press(tab(page, "Téléchargements"));
  await press(page.getByRole("button", { name: "Mettre en pause" }));
  await page.goto("/#livre/8");
  mp3.hold = () => false;
  await press(page.getByRole("button", { name: "Reprendre", exact: true }));
  await expect(page.getByText(/^Disponible hors ligne, /)).toBeVisible();
});

test("stockage plein : message, puis reprise", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "audio" && !localStorage.getItem("libre")) throw new DOMException("plein", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await page.goto("/#livre/64");
  await press(downloadButton(page));
  await expect(page.getByText("En pause, plus de place")).toBeVisible();
  await press(page.getByRole("button", { name: "Ouvrir les téléchargements" }));
  await expect(page.getByRole("alert")).toContainText("Il n’y a plus de place sur cet appareil");
  await page.evaluate(() => localStorage.setItem("libre", "1"));
  await press(page.getByRole("button", { name: "Reprendre" }));
  await expect(removeButton(page, "3 Jean")).toBeVisible();
});

test("la suppression demande confirmation", async ({ page }) => {
  await download(page, 8);
  await press(tab(page, "Téléchargements"));
  const remove = removeButton(page, "Ruth");
  await press(remove);
  const confirm = page.getByRole("dialog", { name: "Supprimer Ruth de cet appareil ?" });
  await press(confirm.getByRole("button", { name: "Annuler" }));
  await expect(confirm).toBeHidden();
  await expect(remove).toBeVisible();

  await press(remove);
  await press(confirm.getByRole("button", { name: "Supprimer" }));
  await expect(page.getByRole("heading", { name: "Écoutez sans connexion" })).toBeVisible();
  await expect(page.getByText("Ruth n’est plus sur cet appareil.")).toBeAttached();
});

test("« Supprimer » s'aligne sur le texte et reste facile à toucher", async ({ page }) => {
  await download(page, 8);
  const remove = removeButton(page, "Ruth");
  const line = remove.locator("..");
  // Sur la même ligne, le mot touche la marge de droite ; passé à la ligne, celle de gauche.
  for (const width of [page.viewportSize()?.width ?? 0, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const above = await box(line);
    const text = await box(remove.locator("span"));
    expect((await box(remove)).height).toBeGreaterThanOrEqual(44);
    const wrapped = text.x < above.x + 40;
    const gap = wrapped ? text.x - above.x : above.x + above.width - (text.x + text.width);
    expect(Math.abs(gap)).toBeLessThanOrEqual(1);
    if (width === 320) expect(wrapped).toBe(true);
  }
});

test("deux onglets : chaque chapitre n'est téléchargé qu'une fois", async ({ page, context, mp3 }) => {
  mp3.hold = () => true;
  await page.goto("/#livre/8");
  const second = await context.newPage();
  await second.goto("/#livre/8");
  await press(downloadButton(page));
  await expect.poll(() => mp3.downloads.length).toBe(2);
  // Le second onglet voit la file, et ne lance rien de son côté.
  await expect(second.getByRole("button", { name: "Annuler le téléchargement de Ruth" })).toBeVisible();
  expect(mp3.downloads).toHaveLength(2);

  mp3.hold = () => false;
  await page.close();
  await expect(second.getByText(/^Disponible hors ligne, /)).toBeVisible();
  // Les deux requêtes interrompues avec le premier onglet sont les seules refaites.
  expect([...mp3.downloads].sort()).toEqual(["8/1", "8/1", "8/2", "8/2", "8/3", "8/4"]);
});

test("deux onglets ouverts jusqu'au bout : aucun doublon", async ({ page, context, mp3 }) => {
  await page.goto("/#livre/8");
  const second = await context.newPage();
  await second.goto("/#livre/8");
  await press(downloadButton(page));
  for (const tabPage of [page, second]) await expect(tabPage.getByText(/^Disponible hors ligne, /)).toBeVisible();
  expect([...mp3.downloads].sort()).toEqual(RUTH);
});
