// Livres et nombre de chapitres, relevés sur
// https://www.wordproject.org/bibles/audio/07_french/index.htm
// L'ordre compte : la position d'un livre (1 à 66) sert à former l'adresse du MP3.
const SECTIONS = [
  { testament: "Ancien Testament", name: "Pentateuque", color: "#1f3a68", books: [["Genèse", 50], ["Exode", 40], ["Lévitique", 27], ["Nombres", 36], ["Deutéronome", 34]] },
  { testament: "Ancien Testament", name: "Livres historiques", color: "#2c6157", books: [["Josué", 24], ["Juges", 21], ["Ruth", 4], ["1 Samuel", 31], ["2 Samuel", 24], ["1 Rois", 22], ["2 Rois", 25], ["1 Chroniques", 29], ["2 Chroniques", 36], ["Esdras", 10], ["Néhémie", 13], ["Esther", 10]] },
  { testament: "Ancien Testament", name: "Livres poétiques", color: "#7a5410", books: [["Job", 42], ["Psaumes", 150], ["Proverbes", 31], ["Ecclésiaste", 12], ["Cantique", 8]] },
  { testament: "Ancien Testament", name: "Prophètes", color: "#59416f", books: [["Esaïe", 66], ["Jérémie", 52], ["Lamentations", 5], ["Ezéchiel", 48], ["Daniel", 12], ["Osée", 14], ["Joël", 3], ["Amos", 9], ["Abdias", 1], ["Jonas", 4], ["Michée", 7], ["Nahum", 3], ["Habacuc", 3], ["Sophonie", 3], ["Aggée", 2], ["Zacharie", 14], ["Malachi", 4]] },
  { testament: "Nouveau Testament", name: "Évangiles et Actes", color: "#1f3a68", books: [["Matthieu", 28], ["Marc", 16], ["Luc", 24], ["Jean", 21], ["Actes", 28]] },
  { testament: "Nouveau Testament", name: "Lettres de Paul", color: "#2c6157", books: [["Romains", 16], ["1 Corinthiens", 16], ["2 Corinthiens", 13], ["Galates", 6], ["Ephésiens", 6], ["Philippiens", 4], ["Colossiens", 4], ["1 Thessaloniciens", 5], ["2 Thessaloniciens", 3], ["1 Timothée", 6], ["2 Timothée", 4], ["Tite", 3], ["Philémon", 1]] },
  { testament: "Nouveau Testament", name: "Autres lettres", color: "#7a5410", books: [["Hébreux", 13], ["Jacques", 5], ["1 Pierre", 5], ["2 Pierre", 3], ["1 Jean", 5], ["2 Jean", 1], ["3 Jean", 1], ["Jude", 1]] },
  { testament: "Nouveau Testament", name: "Apocalypse", color: "#59416f", books: [["Apocalypse", 22]] },
];
