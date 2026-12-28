/**
 * Mises à jour de l'interface (service worker).
 *
 * Une mise à jour attend l'accord de l'utilisateur : elle n'est appliquée que par `apply()`,
 * jamais pendant l'écoute (voir docs/architecture.md). Le service worker est généré par
 * vite-plugin-pwa en mode `prompt` : il attend un message SKIP_WAITING.
 */

export interface UpdateSnapshot {
  /** Vrai si une nouvelle version est prête et attend `apply()`. */
  readonly available: boolean;
}

export interface Updater {
  /** Référence stable, compatible `useSyncExternalStore`. */
  subscribe(listener: () => void): () => void;
  getSnapshot(): UpdateSnapshot;
  /** Active la version en attente, puis recharge la page une seule fois. Sans mise à jour, ne fait rien. */
  apply(): void;
}

export interface UpdateDeps {
  /** Le service worker n'est enregistré qu'en production. */
  production: boolean;
  /** `navigator.serviceWorker`, absent si le navigateur ne le gère pas. */
  container: Pick<ServiceWorkerContainer, "controller" | "register" | "addEventListener"> | undefined;
  /** `document` : porte `visibilitychange`. */
  visibility: EventTarget;
  isVisible: () => boolean;
  reload: () => void;
  now: () => number;
}

/** Au plus une vérification par heure, au retour au premier plan. */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

function browserUpdateDeps(): UpdateDeps {
  const inBrowser = typeof window !== "undefined" && typeof document !== "undefined";
  return {
    production: import.meta.env.PROD,
    container: inBrowser && "serviceWorker" in navigator ? navigator.serviceWorker : undefined,
    visibility: inBrowser ? document : new EventTarget(),
    isVisible: () => inBrowser && document.visibilityState === "visible",
    reload: () => window.location.reload(),
    now: () => Date.now(),
  };
}

export function createUpdater(overrides: Partial<UpdateDeps> = {}): Updater {
  const deps: UpdateDeps = { ...browserUpdateDeps(), ...overrides };
  const listeners = new Set<() => void>();
  let registration: ServiceWorkerRegistration | null = null;
  let snapshot: UpdateSnapshot = { available: false };
  let lastCheck = Number.NEGATIVE_INFINITY;
  let applying = false;
  let reloaded = false;

  function setAvailable(available: boolean): void {
    if (snapshot.available === available) return;
    snapshot = { available };
    for (const listener of listeners) listener();
  }

  /**
   * Une version attend si un service worker en attente existe ET qu'une page déjà contrôlée
   * tourne. À la toute première installation, il n'y a pas de contrôleur : rien n'attend.
   */
  function refresh(reg: ServiceWorkerRegistration): void {
    setAvailable(reg.waiting !== null && deps.container?.controller != null);
  }

  function watch(reg: ServiceWorkerRegistration): void {
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed") refresh(reg);
      });
    });
  }

  function checkForUpdate(): void {
    if (!registration) return;
    const now = deps.now();
    if (now - lastCheck < UPDATE_CHECK_INTERVAL_MS) return;
    lastCheck = now;
    registration.update().catch(() => {
      // Hors ligne, la vérification échoue : on réessaiera au prochain retour au premier plan.
      lastCheck = Number.NEGATIVE_INFINITY;
    });
  }

  if (deps.production && deps.container) {
    const container = deps.container;
    container.register("/sw.js").then(
      (reg) => {
        registration = reg;
        watch(reg);
        refresh(reg);
      },
      () => {
        // Pas de service worker : l'application fonctionne, sans mise hors ligne ni mise à jour.
      },
    );
  }

  deps.visibility.addEventListener("visibilitychange", () => {
    if (deps.isVisible()) checkForUpdate();
  });

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getSnapshot() {
      return snapshot;
    },

    apply() {
      const waiting = registration?.waiting;
      const container = deps.container;
      if (!container || applying) return;
      if (!waiting) {
        // Déjà appliquée depuis un autre onglet : il ne reste qu'à recharger celui-ci.
        if (snapshot.available) deps.reload();
        return;
      }
      applying = true;
      // Un seul rechargement, même si le contrôleur change plusieurs fois.
      container.addEventListener("controllerchange", () => {
        if (reloaded) return;
        reloaded = true;
        deps.reload();
      });
      waiting.postMessage({ type: "SKIP_WAITING" });
    },
  };
}
