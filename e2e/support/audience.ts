/** Faux comptage : comme celui de Vercel, il envoie l'adresse avec sa fin (« #livre/8 ») si on ne la retire pas. */
import type { BrowserContext } from "@playwright/test";

const SCRIPT = `(() => {
  let before = (event) => event;
  window.va = (kind, value) => {
    if (kind === "beforeSend") return void (before = value);
    const url = new URL(location.href);
    url.pathname = value.path;
    fetch("/_vercel/insights/view", { method: "POST", body: before({ type: kind, url: url.href }).url });
  };
})()`;

export async function installAudience(context: BrowserContext): Promise<string[]> {
  const views: string[] = [];
  await context.route("**/_vercel/insights/*", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ contentType: "application/javascript", body: SCRIPT });
    views.push(route.request().postData() ?? "");
    return route.fulfill({ status: 200 });
  });
  return views;
}
