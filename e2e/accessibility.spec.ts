import type { Page } from "@playwright/test";
import {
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
import { audit, layout } from "./support/audit";
import { fillHistory } from "./support/history";
import type { Mp3Host } from "./support/mp3";
import { copySite } from "./support/site";

type Check = (page: Page, state: string) => Promise<void>;

/** Chaque parcours amène l'application dans des états, et les fait contrôler. */
const TOURS: Record<string, (page: Page, mp3: Mp3Host, check: Check) => Promise<void>> = {
  "accueil, lecteur et dialogues": async (page, _mp3, check) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "La Bible à écouter" })).toBeVisible();
    await check(page, "première visite");
    await press(page.getByRole("button", { name: "Installer" }));
    await check(page, "guide d'installation");
    await page.keyboard.press("Escape");
    await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
    await playing(page);
    const player = fullPlayer(page);
    await expect(player.getByRole("button", { name: "Lire tout le chapitre" })).toBeVisible();
    await check(page, "lecteur");
    await press(player.getByRole("button", { name: "Lire tout le chapitre" }));
    await press(page.getByRole("button", { name: /^3 Dieu dit/ }));
    await check(page, "texte du chapitre, un verset choisi");
    await press(page.getByRole("button", { name: "Surligner", exact: true }));
    await press(page.getByRole("button", { name: /^4 Dieu vit/ }));
    await press(page.getByRole("button", { name: "Surligner", exact: true }));
    await press(page.getByRole("button", { name: "Réglages de lecture" }));
    await check(page, "réglages de lecture");
    for (const [tone, size] of [["Clair", "Très grand"], ["Sombre", "Petit"]] as const) {
      await page.getByRole("radio", { name: tone }).check();
      await page.getByRole("radio", { name: size }).check();
      await page.keyboard.press("Escape");
      await press(page.getByRole("button", { name: /^5 / }));
      await check(page, `texte, fond ${tone.toLowerCase()}`);
      await press(page.getByRole("button", { name: "Annuler le choix" }));
      await check(page, `texte surligné, fond ${tone.toLowerCase()}`);
      await press(page.getByRole("button", { name: "Réglages de lecture" }));
    }
    await page.keyboard.press("Escape");
    await press(page.getByRole("button", { name: /^Genèse 1 .*changer de chapitre/ }));
    await check(page, "choix du chapitre");
    await page.keyboard.press("Escape");
    await press(page.getByRole("button", { name: /^3 Dieu dit/ }));
    await press(page.getByRole("button", { name: "Partager Genèse 1:3" }));
    await expect(page.getByRole("img", { name: "Image avec le texte de Genèse 1:3" })).toBeVisible();
    await check(page, "partage d'un verset");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await press(player.getByRole("button", { name: /^Vitesse/ }));
    await check(page, "vitesse");
    await page.keyboard.press("Escape");
    await press(player.getByRole("button", { name: /^Minuterie/ }));
    await press(page.getByRole("button", { name: "Dans 15 minutes" }));
    await press(player.getByRole("button", { name: /^Minuterie/ }));
    await check(page, "minuterie");
  },

  écrans: async (page, _mp3, check) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
    await playing(page);
    const player = fullPlayer(page);
    await press(player.getByRole("button", { name: "Favori" }));
    await press(player.getByRole("button", { name: "Réduire le lecteur" }));
    await expect(player).toBeHidden();
    await check(page, "écouter, reprise et favoris");
    await press(tab(page, "Bibliothèque"));
    await check(page, "bibliothèque");
    await page.goto("/#livre/19");
    await expect(page.getByRole("heading", { name: "Psaumes" })).toBeVisible();
    await check(page, "livre en ligne");
    await page.goto("/#telechargements");
    await expect(page.getByRole("heading", { name: "Écoutez sans connexion" })).toBeVisible();
    await check(page, "téléchargements vides");
  },

  "recherche et filtres": async (page, _mp3, check) => {
    await page.goto("/#bibliotheque");
    await press(page.getByRole("button", { name: "Favoris", exact: true }));
    await check(page, "bibliothèque, aucun favori");
    await press(tab(page, "Recherche"));
    await check(page, "recherche, groupes de livres");
    await press(page.getByRole("button", { name: "Prophètes" }));
    await expect(page.getByRole("heading", { name: "Prophètes", level: 1 })).toBeVisible();
    await check(page, "groupe de livres");
    await press(tab(page, "Recherche"));
    await press(page.getByRole("button", { name: "Inquiétude" }));
    await expect(page.getByRole("heading", { name: "Inquiétude", level: 1 })).toBeVisible();
    await check(page, "versets d'un thème");
    await press(tab(page, "Accueil"));
    await press(page.getByRole("button", { name: "Nouveau Testament", exact: true }));
    await expect(page.getByRole("heading", { name: "Lettres de Paul" })).toBeVisible();
    await check(page, "accueil filtré");
    await press(page.getByRole("button", { name: "Sur l’appareil", exact: true }));
    await check(page, "accueil, rien sur l’appareil");
  },

  "plan, marque-page et progression": async (page, _mp3, check) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: /Choisir un plan/ }));
    await check(page, "choix du plan");
    await press(page.getByRole("button", { name: /Les Évangiles en 30 jours/ }));
    await press(page.getByRole("button", { name: "Écouter la portion du jour" }));
    await playing(page);
    const player = await openPlayer(page);
    await press(player.getByRole("button", { name: "Marquer" }));
    await expect(page.getByRole("heading", { name: "Marque-page ajouté" })).toBeVisible();
    await check(page, "marque-page ajouté");
    await page.getByRole("textbox", { name: "Note, si vous voulez" }).fill("Une note assez longue pour passer à la ligne sur un petit écran");
    await press(page.getByRole("button", { name: "Terminé" }));
    await page.keyboard.press("Escape");
    await expect(player).toBeHidden();
    await page.goto("/#livre/40");
    await press(page.getByRole("button", { name: "Favori", exact: true }));
    await press(page.getByRole("button", { name: "Tout marquer comme écouté" }));
    await expect(page.getByText("Livre écouté en entier")).toBeVisible();
    await check(page, "livre écouté et favori");
    await press(page.getByRole("button", { name: "Remettre à zéro" }));
    await check(page, "remise à zéro");
  },

  "préférences enregistrées": async (page, _mp3, check) => {
    await page.addInitScript(() => {
      const now = Math.floor(Date.now() / 1000);
      const mark = { id: "a", ref: { book: 40, chapter: 5 }, seconds: 12, note: "Une note assez longue pour passer à la ligne sur un petit écran" };
      const values = {
        "bible-audio": { book: 40, chapter: 1, time: 3, speed: 1, auto: true, listened: true },
        "bible-audio-livres-favoris": [40],
        "bible-audio-marque-pages": [mark, { ...mark, id: "b", note: "" }],
        "bible-audio-progression": { "40/1": now, "40/2": now },
        "bible-audio-plan": { id: "evangiles", startedAt: now - 60 },
      };
      for (const [key, value] of Object.entries(values)) localStorage.setItem(key, JSON.stringify(value));
    });
    await page.goto("/");
    await press(tab(page, "Bibliothèque"));
    await expect(page.getByRole("heading", { name: "Livres favoris" })).toBeVisible();
    await check(page, "bibliothèque avec favoris et progression");
    await press(tab(page, "Recherche"));
    await page.getByRole("searchbox", { name: "Livre, chapitre, récit, thème" }).fill("noe");
    await expect(page.getByRole("heading", { name: "Récits" })).toBeVisible();
    await check(page, "recherche d’un récit");
    await page.getByRole("searchbox", { name: "Livre, chapitre, récit, thème" }).fill("jean 3");
    await expect(page.getByRole("heading", { name: "Livres", exact: true })).toBeVisible();
    await check(page, "recherche");
    await press(tab(page, "Accueil"));
    await expect(page.getByRole("heading", { name: "Marque-pages" })).toBeVisible();
    await check(page, "plan en cours et marque-pages");
    await press(page.getByRole("button", { name: /Changer de plan/ }));
    await press(page.getByRole("button", { name: "Arrêter le plan" }));
    await expect(page.getByRole("heading", { name: "Arrêter ce plan ?" })).toBeVisible();
    await check(page, "arrêt du plan");
  },

  "menu et statistiques": async (page, _mp3, check) => {
    await page.addInitScript(fillHistory);
    await page.goto("/");
    await press(page.getByRole("button", { name: "Menu, une nouveauté" }));
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await check(page, "menu");
    for (const [address, title] of [
      ["statistiques", "Stats d’écoute"],
      ["recents", "Récents"],
      ["favoris", "Favoris et marque-pages"],
      ["actualites", "Fil d’actualités"],
    ] as const) {
      await page.goto(`/#${address}`);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await check(page, title);
    }
  },

  "préférences et aide": async (page, _mp3, check) => {
    await page.goto("/#preferences");
    await check(page, "préférences");
    await press(page.getByRole("button", { name: /^Modifier.*apparence/i }));
    await check(page, "apparence");
    await page.goto("/#aide");
    await page.getByText("Écouter sans connexion").click();
    await check(page, "aide");
    await page.goto("/#recents");
    await check(page, "récents vides");
    await page.goto("/#favoris");
    await check(page, "aucun favori");
  },

  téléchargements: async (page, mp3, check) => {
    mp3.hold = (key) => key !== "8/1";
    await page.goto("/#livre/8");
    await press(downloadButton(page));
    await expect(chapter(page, "Ruth 1")).toHaveAccessibleName(/disponible hors ligne/);
    await check(page, "livre en cours de téléchargement");
    await press(tab(page, "Téléchargements"));
    await check(page, "téléchargements en cours");
    await press(page.getByRole("button", { name: "Mettre en pause" }));
    await check(page, "téléchargements en pause");
    await page.goto("/#livre/8");
    await expect(page.getByRole("button", { name: "Reprendre", exact: true })).toBeVisible();
    await check(page, "livre en pause");
    mp3.hold = () => false;
    await press(page.getByRole("button", { name: "Reprendre", exact: true }));
    await expect(page.getByText(/^Disponible hors ligne, /)).toBeVisible();
    await check(page, "livre téléchargé");
    await press(tab(page, "Téléchargements"));
    await check(page, "téléchargements prêts");
    await press(removeButton(page, "Ruth"));
    await check(page, "confirmation de suppression");
  },

  "hors ligne et échecs": async (page, mp3, check) => {
    await download(page, 64);
    // Un MP3 effacé par le navigateur : livre en échec au redémarrage.
    await download(page, 8);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open("bible-audio");
          open.onsuccess = () => {
            const write = open.result.transaction("audio", "readwrite");
            write.objectStore("audio").delete("8/2");
            write.oncomplete = () => resolve();
          };
        }),
    );
    await page.reload();
    await expect(page.getByText(/Le navigateur a effacé des chapitres/)).toBeVisible();
    await expect(removeButton(page, "Ruth")).toBeVisible();
    await check(page, "livre en échec");
    await page.goto("/#telechargements");
    await expect(removeButton(page, "Ruth")).toBeVisible();
    await check(page, "téléchargements en échec");
    await mp3.setOffline(true);
    await page.goto("/#livre/1");
    await chapter(page, "Genèse 5").click({ force: true });
    await expect(page.getByRole("alert")).toBeVisible();
    await check(page, "livre hors ligne avec erreur");
    await openPlayer(page);
    await check(page, "lecteur en erreur");
    await page.keyboard.press("Escape");
    await press(tab(page, "Bibliothèque"));
    await check(page, "bibliothèque hors ligne");
  },

  "stockage plein": async (page, _mp3, check) => {
    await page.addInitScript(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === "audio") throw new DOMException("plein", "QuotaExceededError");
        return put.apply(this, args);
      };
    });
    await page.goto("/#livre/64");
    await press(downloadButton(page));
    await expect(page.getByRole("alert")).toBeVisible();
    await check(page, "livre, stockage plein");
    await page.goto("/#telechargements");
    await expect(page.getByRole("alert")).toBeVisible();
    await check(page, "téléchargements, stockage plein");
  },

  "sans base de données": async (page, _mp3, check) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("refus", "SecurityError");
      };
    });
    await page.goto("/#telechargements");
    await expect(page.getByRole("alert")).toBeVisible();
    await check(page, "téléchargements indisponibles");
    await page.goto("/#livre/8");
    await check(page, "livre sans téléchargement");
  },

  "nouvelle version": async (page, _mp3, check) => {
    const site = await copySite();
    try {
      await page.goto(site.url);
      await page.evaluate(async () => void (await navigator.serviceWorker.ready));
      await page.reload();
      await site.release();
      await page.reload();
      await expect(page.getByText("Nouvelle version disponible.")).toBeVisible();
      await check(page, "mise à jour proposée");
    } finally {
      await site.close();
    }
  },
};

for (const [name, tour] of Object.entries(TOURS)) {
  test(`axe, cibles et largeur : ${name}`, async ({ page, mp3 }) => {
    // Chaque écran passe deux fois dans axe : jusqu'à 35 s en tout sur les machines de la CI.
    test.setTimeout(90_000);
    await tour(page, mp3, audit);
  });

  // 1280 px de large à 400 % de zoom, soit 320 px : la mise en page suit, sans rien couper.
  test(`à 320 px : ${name}`, async ({ page, mp3 }, info) => {
    test.skip(info.project.name !== "mobile", "même largeur dans les deux projets");
    await page.setViewportSize({ width: 320, height: 640 });
    await tour(page, mp3, layout);
  });
}

/** Zoom du navigateur : moins de pixels CSS. À 200 % et 400 %, rien ne déborde ni ne disparaît. */
test("zoom 200 % et 400 % : lecteur utilisable", async ({ page }, info) => {
  test.skip(info.project.name !== "ordinateur", "le zoom concerne la fenêtre d'ordinateur");
  await page.goto("/#livre/8");
  await press(chapter(page, "Ruth 1"));
  await playing(page);
  for (const [width, height] of [
    [640, 400],
    [320, 256],
  ] as const) {
    await page.setViewportSize({ width, height });
    await layout(page, `livre à ${width}×${height}`);
    // Le contenu garde de la place entre les barres fixes, et le dernier élément reste atteignable.
    const last = page.locator("#contenu li button").last();
    await last.focus();
    await expect(last).toBeInViewport({ ratio: 1 });
    expect(await last.evaluate((e) => {
      const { x, y, width: w, height: h } = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(x + w / 2, y + h / 2));
    })).toBe(true);
    const player = await openPlayer(page);
    await layout(page, `lecteur à ${width}×${height}`);
    for (const name of ["Réduire le lecteur", "Pause", "Chapitre suivant"]) {
      const control = player.getByRole("button", { name });
      await control.scrollIntoViewIfNeeded();
      await expect(control).toBeInViewport({ ratio: 1 });
    }
    await page.keyboard.press("Escape");
    await expect(player).toBeHidden();
  }
});

test("texte agrandi à 200 % : rien ne déborde", async ({ page }) => {
  for (const address of ["/", "/#bibliotheque", "/#livre/46", "/#telechargements", "/#statistiques", "/#preferences", "/#actualites", "/#aide"]) {
    await page.goto(address);
    await page.addStyleTag({ content: ":root { font-size: 200% }" });
    await layout(page, `texte à 200 %, ${address}`);
  }
  await page.goto("/");
  await page.addStyleTag({ content: ":root { font-size: 200% }" });
  await press(page.getByRole("button", { name: "Menu", exact: true }));
  await layout(page, "texte à 200 %, menu");
  await page.goto("/#livre/46");
  await page.reload();
  await press(chapter(page, "1 Corinthiens 1"));
  await playing(page);
  await openPlayer(page);
  await page.addStyleTag({ content: ":root { font-size: 200% }" });
  await layout(page, "texte à 200 %, lecteur");
});

test("mouvement réduit : ni transition ni défilement animé", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  await expect(fullPlayer(page)).toBeVisible();
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll("*")]
      .filter((element) => {
        const style = getComputedStyle(element);
        const seconds = (list: string) => list.split(",").some((value) => parseFloat(value) > 0.001);
        return seconds(style.transitionDuration) || seconds(style.animationDuration);
      })
      .map((element) => `${element.tagName}.${element.getAttribute("class")}`),
  );
  expect(moving).toEqual([]);
});

test("ordre du focus : celui de la lecture, et le lecteur retient le focus", async ({ page }) => {
  await page.goto("/");
  expect(await page.locator("[tabindex]:not([tabindex='0']):not([tabindex='-1'])").count()).toBe(0);
  await press(page.getByRole("button", { name: "Écouter Genèse 1" }));
  const player = fullPlayer(page);
  await expect(player.getByRole("button", { name: "Réduire le lecteur" })).toBeFocused();
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    // « body » : le focus passe par les commandes du navigateur, jamais par la page sous le lecteur.
    expect(
      await page.evaluate(() => {
        const focused = document.activeElement;
        return focused === document.body || !!focused?.closest("dialog");
      }),
    ).toBe(true);
  }
});
