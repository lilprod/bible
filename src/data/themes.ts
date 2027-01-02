/**
 * Versets choisis, par thème. Numéros de la Segond : [livre, chapitre, premier verset, dernier verset].
 * Après un changement, lancer `node scripts/build-passages.mjs` : il ajoute le texte dans passages.json.
 */
export type PassageRef = readonly [book: number, chapter: number, from: number, to?: number];

export interface Theme {
  /** Dans l'adresse de l'écran. */
  readonly id: string;
  readonly name: string;
  /** Chapitre dont l'image illustre le thème. */
  readonly cover: readonly [book: number, chapter: number];
  readonly passages: readonly PassageRef[];
}

export const THEMES: readonly Theme[] = [
  { id: "amour", name: "Amour", cover: [43, 13], passages: [[43, 3, 16], [46, 13, 4, 7], [62, 4, 11], [45, 8, 38, 39], [43, 13, 34], [43, 15, 13], [45, 5, 8], [62, 4, 19]] },
  { id: "foi", name: "Foi", cover: [1, 22], passages: [[58, 11, 1], [41, 9, 23], [40, 17, 20], [49, 2, 8], [43, 6, 47], [45, 10, 17], [59, 2, 17], [43, 20, 29]] },
  { id: "esperance", name: "Espérance", cover: [1, 8], passages: [[24, 29, 11], [23, 40, 31], [25, 3, 25], [45, 15, 13], [45, 8, 28], [58, 10, 23], [19, 71, 5], [66, 21, 4]] },
  { id: "paix", name: "Paix", cover: [42, 2], passages: [[43, 14, 27], [50, 4, 6, 7], [4, 6, 24, 26], [23, 26, 3], [43, 16, 33], [40, 5, 9], [19, 4, 9], [51, 3, 15]] },
  { id: "force", name: "Force", cover: [9, 17], passages: [[6, 1, 9], [23, 41, 10], [50, 4, 13], [19, 28, 7], [19, 46, 2], [55, 1, 7], [47, 4, 16], [49, 6, 10]] },
  { id: "joie", name: "Joie", cover: [19, 150], passages: [[50, 4, 4], [19, 118, 24], [45, 12, 12], [19, 16, 11], [52, 5, 16, 18], [19, 126, 5], [35, 3, 18], [43, 15, 11]] },
  { id: "pardon", name: "Pardon", cover: [42, 15], passages: [[62, 1, 9], [19, 103, 12], [49, 4, 32], [40, 6, 14], [51, 3, 13], [23, 1, 18], [19, 51, 12], [42, 6, 37]] },
  { id: "consolation", name: "Consolation", cover: [43, 11], passages: [[40, 11, 28], [19, 23, 4], [19, 34, 19], [40, 5, 4], [23, 66, 13], [19, 147, 3], [43, 14, 1], [19, 30, 6]] },
  { id: "inquietude", name: "Inquiétude", cover: [41, 4], passages: [[60, 5, 6, 7], [40, 6, 34], [40, 6, 26], [19, 55, 23], [19, 94, 19], [19, 56, 4], [20, 12, 25], [19, 121, 2]] },
  { id: "sagesse", name: "Sagesse", cover: [11, 3], passages: [[20, 3, 5, 6], [59, 1, 5], [19, 119, 105], [20, 9, 10], [20, 16, 9], [19, 90, 12], [20, 4, 23], [40, 7, 24]] },
  { id: "priere", name: "Prière", cover: [40, 26], passages: [[40, 7, 7], [40, 6, 9, 13], [24, 33, 3], [19, 145, 18], [62, 5, 14], [59, 5, 16], [40, 18, 20], [45, 8, 26]] },
  { id: "famille", name: "Famille", cover: [8, 1], passages: [[8, 1, 16], [6, 24, 15], [19, 127, 3], [5, 6, 6, 7], [20, 22, 6], [20, 17, 17], [49, 6, 1, 3], [46, 16, 14]] },
];
