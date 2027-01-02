import type { AudioStore, Catalog, ChapterKey } from "../types";
import { hasErrorName, type Database } from "./database";

/**
 * MP3 enregistrés. Un fichier effacé ou illisible donne `undefined`, comme un chapitre absent :
 * le lecteur se rabat alors sur le réseau. `onMissing` signale ce cas à la file.
 */
export function createAudioStore(
  db: Database,
  catalog: Catalog,
  onMissing: (key: ChapterKey) => void,
): AudioStore {
  return {
    async get(ref) {
      if (!catalog.isValid(ref)) return undefined;
      const key = catalog.toKey(ref);
      try {
        const { blob, size } = await db.readAudio(key);
        if (blob === undefined && size === undefined) return undefined;
        if (blob !== undefined && blob.size === size) {
          // Le navigateur peut garder la fiche d'un Blob dont il a perdu le contenu.
          await blob.slice(0, 1).arrayBuffer();
          return blob;
        }
      } catch (error) {
        // Autre erreur : la base ne répond pas, ce qui ne dit rien de l'état du fichier.
        if (!hasErrorName(error, "NotFoundError", "NotReadableError", "DataError")) return undefined;
      }
      onMissing(key);
      return undefined;
    },
  };
}
