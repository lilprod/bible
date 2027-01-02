import { expect, test } from "./support/app";

const paths = (views: readonly string[]) => views.map((url) => url.replace(/^https?:\/\/[^/]+/, ""));

test("comptage : l'ouverture est comptée, jamais le livre ouvert", async ({ page, views }) => {
  await page.goto("/#livre/8");
  await expect(page).toHaveTitle("Ruth · Bible audio");
  await expect.poll(() => paths(views)).toEqual(["/"]);
  await page.goto("/presentation/");
  await expect.poll(() => paths(views)).toEqual(["/", "/presentation/"]);
});

test("comptage : une installation n'est comptée qu'une fois", async ({ page, views }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await page.goto("/");
  await expect.poll(() => paths(views).sort()).toEqual(["/application", "/installation"]);
  await page.reload();
  await expect.poll(() => paths(views).sort()).toEqual(["/application", "/application", "/installation"]);
});
