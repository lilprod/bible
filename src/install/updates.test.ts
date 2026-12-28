import { describe, expect, it, vi } from "vitest";
import { createUpdater, UPDATE_CHECK_INTERVAL_MS, type UpdateDeps } from "./updates";

class FakeWorker extends EventTarget {
  state = "installed";
  postMessage = vi.fn();
}

class FakeRegistration extends EventTarget {
  waiting: FakeWorker | null = null;
  installing: FakeWorker | null = null;
  update = vi.fn(() => Promise.resolve());
}

class FakeContainer extends EventTarget {
  controller: FakeWorker | null = null;
  registration = new FakeRegistration();
  register = vi.fn(() => Promise.resolve(this.registration));
}

type Container = NonNullable<UpdateDeps["container"]>;

function setup(options: { production?: boolean; withController?: boolean; withContainer?: boolean } = {}) {
  const container = new FakeContainer();
  if (options.withController ?? true) container.controller = new FakeWorker();
  const visibility = new EventTarget();
  const deps = {
    production: options.production ?? true,
    container: (options.withContainer ?? true) ? (container as unknown as Container) : undefined,
    visibility,
    visible: true,
    now: 0,
    reload: vi.fn(),
  };
  const updater = createUpdater({
    production: deps.production,
    container: deps.container,
    visibility,
    isVisible: () => deps.visible,
    now: () => deps.now,
    reload: deps.reload,
  });
  return { container, visibility, updater, deps };
}

/** Laisse passer les promesses de register(). */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("enregistrement", () => {
  it("n'enregistre pas le service worker hors production", async () => {
    const { container, updater } = setup({ production: false });
    await flush();
    expect(container.register).not.toHaveBeenCalled();
    expect(updater.getSnapshot()).toEqual({ available: false });
  });

  it("enregistre /sw.js en production", async () => {
    const { container } = setup();
    await flush();
    expect(container.register).toHaveBeenCalledWith("/sw.js");
  });

  it("sans service worker dans le navigateur, reste inerte", async () => {
    const { updater } = setup({ withContainer: false });
    await flush();
    expect(updater.getSnapshot()).toEqual({ available: false });
    updater.apply();
  });
});

describe("première installation", () => {
  it("ne signale aucune mise à jour, même avec un worker en attente, sans contrôleur", async () => {
    const { container, updater } = setup({ withController: false });
    container.registration.waiting = new FakeWorker();
    await flush();
    expect(updater.getSnapshot()).toEqual({ available: false });
  });

  it("ne recharge pas sans appel à apply()", async () => {
    const { container, deps } = setup({ withController: false });
    await flush();
    container.dispatchEvent(new Event("controllerchange"));
    expect(deps.reload).not.toHaveBeenCalled();
  });
});

describe("mise à jour disponible", () => {
  it("signale une version en attente, au démarrage", async () => {
    const { container, updater } = setup();
    container.registration.waiting = new FakeWorker();
    await flush();
    expect(updater.getSnapshot()).toEqual({ available: true });
  });

  it("signale une version qui finit son installation", async () => {
    const { container, updater } = setup();
    await flush();
    const listener = vi.fn();
    updater.subscribe(listener);
    const installing = new FakeWorker();
    installing.state = "installing";
    container.registration.installing = installing;
    container.registration.dispatchEvent(new Event("updatefound"));
    installing.state = "installed";
    container.registration.waiting = installing;
    installing.dispatchEvent(new Event("statechange"));
    expect(updater.getSnapshot()).toEqual({ available: true });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("apply() envoie SKIP_WAITING au worker en attente", async () => {
    const { container, updater } = setup();
    const waiting = new FakeWorker();
    container.registration.waiting = waiting;
    await flush();
    updater.apply();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("apply() recharge une seule fois, même si controllerchange arrive deux fois", async () => {
    const { container, updater, deps } = setup();
    container.registration.waiting = new FakeWorker();
    await flush();
    updater.apply();
    updater.apply();
    container.dispatchEvent(new Event("controllerchange"));
    container.dispatchEvent(new Event("controllerchange"));
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it("apply() recharge si un autre onglet a déjà appliqué la mise à jour", async () => {
    const { container, updater, deps } = setup();
    container.registration.waiting = new FakeWorker();
    await flush();
    container.registration.waiting = null;
    updater.apply();
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it("apply() sans version en attente ne fait rien", async () => {
    const { container, updater, deps } = setup();
    await flush();
    updater.apply();
    container.dispatchEvent(new Event("controllerchange"));
    expect(deps.reload).not.toHaveBeenCalled();
  });
});

describe("vérification au retour au premier plan", () => {
  it("vérifie au plus une fois par heure", async () => {
    const { container, visibility, deps } = setup();
    await flush();
    const check = () => visibility.dispatchEvent(new Event("visibilitychange"));

    check();
    expect(container.registration.update).toHaveBeenCalledTimes(1);

    deps.now = UPDATE_CHECK_INTERVAL_MS - 1;
    check();
    expect(container.registration.update).toHaveBeenCalledTimes(1);

    deps.now = UPDATE_CHECK_INTERVAL_MS;
    check();
    expect(container.registration.update).toHaveBeenCalledTimes(2);
  });

  it("ne vérifie pas quand la page passe en arrière-plan", async () => {
    const { container, visibility, deps } = setup();
    await flush();
    deps.visible = false;
    visibility.dispatchEvent(new Event("visibilitychange"));
    expect(container.registration.update).not.toHaveBeenCalled();
  });

  it("après un échec (hors ligne), réessaie au retour suivant", async () => {
    const { container, visibility } = setup();
    await flush();
    container.registration.update.mockRejectedValueOnce(new Error("hors ligne"));
    visibility.dispatchEvent(new Event("visibilitychange"));
    await flush();
    visibility.dispatchEvent(new Event("visibilitychange"));
    expect(container.registration.update).toHaveBeenCalledTimes(2);
  });
});
