/**
 * Installation de l'application sur l'écran d'accueil.
 *
 * `createInstaller` écoute `beforeinstallprompt` dès sa création : l'appeler au démarrage,
 * avant le rendu, pour ne pas manquer l'événement (il arrive tôt, une seule fois).
 */

/** `prompt` : le navigateur propose son invite. `ios`, `mac-safari`, `manual` : il faut guider l'utilisateur. */
export type InstallMethod = "prompt" | "ios" | "mac-safari" | "manual";

/** `accepted` ou `dismissed` : réponse de l'utilisateur à l'invite. `unavailable` : pas d'invite à montrer. */
export type InstallResult = "accepted" | "dismissed" | "unavailable";

export interface InstallSnapshot {
  /** Vrai si l'application tourne déjà installée (mode autonome). */
  readonly installed: boolean;
  readonly method: InstallMethod;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export interface InstallDeps {
  /** Objet qui reçoit `beforeinstallprompt` et `appinstalled` : `window` dans le navigateur. */
  target: EventTarget;
  userAgent: string;
  /** iPadOS se présente comme un Mac, mais avec un écran tactile. */
  maxTouchPoints: number;
  /** Vrai si l'application tourne déjà installée. */
  isStandalone: () => boolean;
}

export interface Installer {
  /** Référence stable, compatible `useSyncExternalStore`. */
  subscribe(listener: () => void): () => void;
  getSnapshot(): InstallSnapshot;
  /** Déclenche l'invite native. Sans invite disponible, rend `unavailable`. */
  install(): Promise<InstallResult>;
}

const IOS_PATTERN = /iPhone|iPad|iPod/;
const MAC_PATTERN = /Macintosh/;
// Safari sur Mac seulement : Chrome, Edge, Opera, Firefox et Android ont tous un jeton « Safari/ ».
const NOT_SAFARI_PATTERN = /Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS|Android/;

/** Détermine la méthode d'installation à proposer, d'après l'agent utilisateur. */
export function detectInstallMethod(userAgent: string, maxTouchPoints: number, hasPrompt: boolean): InstallMethod {
  const ios = IOS_PATTERN.test(userAgent) || (MAC_PATTERN.test(userAgent) && maxTouchPoints > 1);
  if (ios) return "ios";
  if (hasPrompt) return "prompt";
  if (MAC_PATTERN.test(userAgent) && /Safari\//.test(userAgent) && !NOT_SAFARI_PATTERN.test(userAgent)) return "mac-safari";
  return "manual";
}

interface NavigatorWithStandalone extends Navigator {
  /** Propriété propre à Safari sur iOS. */
  standalone?: boolean;
}

function browserInstallDeps(): InstallDeps {
  const inBrowser = typeof window !== "undefined" && typeof navigator !== "undefined";
  return {
    target: inBrowser ? window : new EventTarget(),
    userAgent: inBrowser ? navigator.userAgent : "",
    maxTouchPoints: inBrowser ? navigator.maxTouchPoints : 0,
    isStandalone: () => {
      if (!inBrowser) return false;
      const iosStandalone = (navigator as NavigatorWithStandalone).standalone === true;
      return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
    },
  };
}

export function createInstaller(overrides: Partial<InstallDeps> = {}): Installer {
  const deps: InstallDeps = { ...browserInstallDeps(), ...overrides };
  const listeners = new Set<() => void>();
  let deferred: BeforeInstallPromptEvent | null = null;
  let installed = deps.isStandalone();
  let asking: Promise<InstallResult> | null = null;

  function compute(): InstallSnapshot {
    return {
      installed,
      method: detectInstallMethod(deps.userAgent, deps.maxTouchPoints, deferred !== null),
    };
  }

  let snapshot = compute();

  function refresh(): void {
    const next = compute();
    if (next.installed === snapshot.installed && next.method === snapshot.method) return;
    snapshot = next;
    for (const listener of listeners) listener();
  }

  deps.target.addEventListener("beforeinstallprompt", (event) => {
    // Chrome affiche sa propre bannière : on garde l'événement pour notre bouton.
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    refresh();
  });

  deps.target.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    refresh();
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

    install() {
      // Un seul appel à la fois : prompt() ne peut pas être rappelé pendant l'invite.
      if (asking) return asking;
      const event = deferred;
      if (!event) return Promise.resolve("unavailable");
      asking = event.prompt().then(
        (choice): InstallResult => {
          // L'événement ne sert qu'une fois. Sur acceptation, appinstalled suit et met à jour `installed`.
          asking = null;
          deferred = null;
          refresh();
          return choice.outcome;
        },
        (): InstallResult => {
          // Échec de l'invite (geste utilisateur absent, par exemple) : l'événement reste utilisable.
          asking = null;
          return "unavailable";
        },
      );
      return asking;
    },
  };
}
