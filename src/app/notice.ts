import { createValue } from "./store";

export interface Notice {
  readonly title: string;
  readonly text: string;
}

/** Message affiché jusqu'à ce qu'on le ferme. */
export const notice = createValue<Notice | null>(null);

/** Un réglage, un favori ou un marque-page n'a pas pu être écrit. */
export function warnUnsaved(): void {
  notice.set({
    title: "Cet appareil refuse d’enregistrer vos changements",
    text: "Ils seront perdus à la fermeture. Libérez de la place, ou quittez la navigation privée.",
  });
}
