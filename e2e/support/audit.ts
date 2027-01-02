/** Contrôle d'un état d'écran : axe en clair et en sombre, cibles tactiles, pas de défilement horizontal. */
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect } from "./app";

export async function audit(page: Page, state: string): Promise<void> {
  for (const colorScheme of ["light", "dark"] as const) {
    // Sans animation : les couleurs mesurées sont les couleurs finales.
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), colorScheme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const severe = violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id} : ${v.nodes.map((node) => node.target.join(" ")).join(" | ")}`);
    expect.soft(severe, `axe, ${state}, ${colorScheme}`).toEqual([]);
  }
  await layout(page, state);
}

export async function layout(page: Page, state: string): Promise<void> {
  const found = await page.evaluate(() => {
    // Dans un dialogue ouvert, le reste de la page n'est pas atteignable.
    const scope = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document;
    const small = [...scope.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex='0']")].flatMap((element) => {
      const { width, height } = element.getBoundingClientRect();
      // Invisible, ou lien d'évitement rangé hors de l'écran tant qu'il n'a pas le focus.
      if (!element.checkVisibility({ visibilityProperty: true }) || element.getAttribute("href") === "#contenu") return [];
      const name = element.getAttribute("aria-label") ?? element.textContent?.trim() ?? element.tagName;
      return width < 43.5 || height < 43.5 ? [`${name} : ${Math.round(width)}×${Math.round(height)}`] : [];
    });
    const root = document.documentElement;
    const wide = [root, ...document.querySelectorAll("dialog[open]")]
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map((element) => `${element.tagName} : ${element.scrollWidth} pour ${element.clientWidth}`);
    return { small, wide };
  });
  expect.soft(found.small, `cibles de moins de 44 px, ${state}`).toEqual([]);
  expect.soft(found.wide, `défilement horizontal, ${state}`).toEqual([]);
}
