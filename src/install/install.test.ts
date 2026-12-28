import { describe, expect, it, vi } from "vitest";
import { createInstaller, type InstallMethod } from "./install";

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  // iPadOS 13 et plus : Safari se présente comme un Mac.
  ipadDesktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  ipadOld: "Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:126.0) Gecko/20100101 Firefox/126.0",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
};

function setup(userAgent: string, maxTouchPoints = 0, standalone = false) {
  const target = new EventTarget();
  const installer = createInstaller({ target, userAgent, maxTouchPoints, isStandalone: () => standalone });
  return { target, installer };
}

/** Événement beforeinstallprompt simulé : `prompt` répond avec l'issue donnée. */
function promptEvent(outcome: "accepted" | "dismissed" | "reject" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  const prompt = vi.fn(() =>
    outcome === "reject" ? Promise.reject(new Error("geste absent")) : Promise.resolve({ outcome, platform: "web" }),
  );
  return Object.assign(event, { prompt });
}

describe("détection de la méthode", () => {
  it.each<[string, string, number, boolean, InstallMethod]>([
    ["iPhone Safari", UA.iphone, 5, false, "ios"],
    ["iPad récent (se présente comme un Mac)", UA.ipadDesktop, 5, false, "ios"],
    ["iPad ancien", UA.ipadOld, 5, false, "ios"],
    ["Mac Safari", UA.macSafari, 0, false, "mac-safari"],
    ["Android Chrome, sans invite pour l'instant", UA.android, 5, false, "manual"],
    ["Android Chrome, avec invite", UA.android, 5, true, "prompt"],
    ["Firefox", UA.firefox, 0, false, "manual"],
    ["Chrome sur Mac, sans invite", UA.macChrome, 0, false, "manual"],
    ["Chrome sur Mac, avec invite", UA.macChrome, 0, true, "prompt"],
  ])("%s", (_name, userAgent, touch, withPrompt, expected) => {
    const { target, installer } = setup(userAgent, touch);
    if (withPrompt) target.dispatchEvent(promptEvent());
    expect(installer.getSnapshot().method).toBe(expected);
  });

  it("signale une application déjà installée", () => {
    const { installer } = setup(UA.android, 5, true);
    expect(installer.getSnapshot().installed).toBe(true);
  });

  it("garde la même référence tant que rien ne change", () => {
    const { installer } = setup(UA.firefox);
    expect(installer.getSnapshot()).toBe(installer.getSnapshot());
  });
});

describe("capture de l'invite", () => {
  it("prend beforeinstallprompt, empêche la bannière native et passe en méthode prompt", () => {
    const { target, installer } = setup(UA.android, 5);
    const listener = vi.fn();
    installer.subscribe(listener);
    const event = promptEvent();
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(installer.getSnapshot().method).toBe("prompt");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("ne notifie plus quand la désinscription a eu lieu", () => {
    const { target, installer } = setup(UA.android, 5);
    const listener = vi.fn();
    const unsubscribe = installer.subscribe(listener);
    unsubscribe();
    target.dispatchEvent(promptEvent());
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("install()", () => {
  it("sans invite, rend unavailable", async () => {
    const { installer } = setup(UA.firefox);
    await expect(installer.install()).resolves.toBe("unavailable");
  });

  it("refus : rend dismissed, l'invite ne revient pas", async () => {
    const { target, installer } = setup(UA.android, 5);
    const event = promptEvent("dismissed");
    target.dispatchEvent(event);
    await expect(installer.install()).resolves.toBe("dismissed");
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(installer.getSnapshot().method).toBe("manual");
    await expect(installer.install()).resolves.toBe("unavailable");
  });

  it("acceptation : rend accepted, puis appinstalled passe installed à vrai", async () => {
    const { target, installer } = setup(UA.android, 5);
    target.dispatchEvent(promptEvent("accepted"));
    await expect(installer.install()).resolves.toBe("accepted");
    expect(installer.getSnapshot().installed).toBe(false);
    target.dispatchEvent(new Event("appinstalled"));
    expect(installer.getSnapshot().installed).toBe(true);
  });

  it("deux appels pendant l'invite ne déclenchent qu'un prompt", async () => {
    const { target, installer } = setup(UA.android, 5);
    const event = promptEvent("accepted");
    target.dispatchEvent(event);
    const first = installer.install();
    const second = installer.install();
    await expect(Promise.all([first, second])).resolves.toEqual(["accepted", "accepted"]);
    expect(event.prompt).toHaveBeenCalledTimes(1);
  });

  it("échec de l'invite : rend unavailable et garde l'événement pour un nouvel essai", async () => {
    const { target, installer } = setup(UA.android, 5);
    const event = promptEvent("reject");
    target.dispatchEvent(event);
    await expect(installer.install()).resolves.toBe("unavailable");
    expect(installer.getSnapshot().method).toBe("prompt");
    await expect(installer.install()).resolves.toBe("unavailable");
    expect(event.prompt).toHaveBeenCalledTimes(2);
  });
});
