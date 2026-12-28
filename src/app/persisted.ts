import { warnUnsaved } from "./notice";
import { createValue } from "./store";

/** Valeur gardée dans localStorage et suivie d'un onglet à l'autre. `parse` doit accepter n'importe quoi. */
export function createPersisted<T>(key: string, parse: (data: unknown) => T) {
  /** `undefined` si le stockage ne répond pas : ce qu'on a en mémoire fait alors foi. */
  function read(): T | undefined {
    let text: string | null;
    try {
      text = localStorage.getItem(key);
    } catch {
      return undefined;
    }
    try {
      return parse(JSON.parse(text ?? "null"));
    } catch {
      return parse(null);
    }
  }

  const value = createValue<T>(read() ?? parse(null));
  /** Faux après une écriture refusée : la mémoire fait alors foi, pas le stockage. */
  let writable = true;

  globalThis.addEventListener?.("storage", (event) => {
    const changed = (event as StorageEvent).key;
    if (changed !== null && changed !== key) return;
    const next = read();
    if (next !== undefined) value.set(next);
  });

  return {
    subscribe: value.subscribe,
    get: value.get,
    /** Part du stockage, pour ne pas écraser un autre onglet. */
    update(change: (current: T) => T): void {
      const next = change((writable ? read() : undefined) ?? value.get());
      try {
        localStorage.setItem(key, JSON.stringify(next));
        writable = true;
      } catch {
        // Le changement vaut pour cette ouverture. Prévenir une fois, pas à chaque chapitre.
        if (writable) warnUnsaved();
        writable = false;
      }
      value.set(next);
    },
    /** Faux si la dernière écriture a été refusée. */
    isSaved: () => writable,
  };
}
