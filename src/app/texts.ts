import { formatBytes } from "../ui/format";

export function removalText(name: string, bytes: number): { title: string; text: string } {
  return {
    title: `Supprimer ${name} de cet appareil ?`,
    text: `Vous récupérez ${formatBytes(bytes)}. Vos favoris et votre position sont gardés.`,
  };
}

/** `null` si la place suffit, ou si le navigateur ne donne pas d'estimation. */
export function spaceWarning(neededBytes: number, availableBytes: number | null): string | null {
  if (availableBytes === null || availableBytes >= neededBytes) return null;
  return `Il manque de la place : il faut ${formatBytes(neededBytes)} et il reste ${formatBytes(availableBytes)}. Libérez de la place sur l’appareil, ou téléchargez quelques livres seulement.`;
}

export const COMMAND_FAILED = {
  download: "Le téléchargement n’a pas pu être lancé.",
  cancel: "Le téléchargement n’a pas pu être annulé.",
  remove: "La suppression n’a pas abouti.",
  pause: "La pause n’a pas pu être enregistrée.",
  resume: "La reprise n’a pas pu être lancée.",
} as const;

export const STORAGE_FULL = {
  title: "Il n’y a plus de place sur cet appareil",
  text: "Supprimez un livre déjà écouté : le téléchargement reprendra. Vous pouvez aussi libérer de la place sur l’appareil, puis toucher Reprendre.",
} as const;

export const NO_DATABASE = {
  title: "Les téléchargements ne sont pas disponibles",
  text: "Ce navigateur ne permet pas d’enregistrer des livres, par exemple en navigation privée. Vous pouvez écouter en ligne.",
} as const;
