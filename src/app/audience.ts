/**
 * Comptage anonyme des ouvertures et des installations, par Vercel Web Analytics (sans cookie).
 * Seules des adresses fixes partent : jamais le livre, le chapitre ou l'écran ouverts.
 */
const SCRIPT = "/_vercel/insights/script.js";
const COUNTED = "bible-audio-installation-comptee";

export type AudiencePath = "/" | "/application" | "/installation" | "/presentation/";

type View = { readonly type: string; readonly url: string };
declare global {
  interface Window {
    va?: (kind: "beforeSend" | "pageview", value: unknown) => void;
  }
}

/** Le script de Vercel garde la fin de l'adresse (« #livre/43 ») : on la retire avant l'envoi. */
export function withoutDetails<T extends View>(event: T): T {
  const { origin, pathname } = new URL(event.url);
  return { ...event, url: origin + pathname };
}

/** Hors connexion, le script ne se charge pas et rien n'est compté. */
function count(paths: readonly AudiencePath[], done?: () => void): void {
  const script = document.createElement("script");
  script.src = SCRIPT;
  script.dataset.disableAutoTrack = "1";
  script.onload = () => {
    if (!window.va) return;
    window.va("beforeSend", withoutDetails);
    for (const path of paths) window.va("pageview", { route: path, path });
    done?.();
  };
  document.head.append(script);
}

export const countPresentation = (): void => count(["/presentation/"]);

/** Une installation se compte à la première ouverture depuis l'icône : il n'y a pas d'autre signe commun à tous les appareils. */
export function countOpening(fromIcon: boolean): void {
  if (!fromIcon) return count(["/"]);
  let known = true;
  try {
    known = localStorage.getItem(COUNTED) !== null;
  } catch {
    // Sans stockage, on ne saurait pas éviter les doublons.
  }
  if (known) return count(["/application"]);
  count(["/application", "/installation"], () => {
    try {
      localStorage.setItem(COUNTED, "true");
    } catch {
      // Au pire, cette installation sera comptée deux fois.
    }
  });
}
