# Texte de la Bible

Le dossier `public/texte` contient un fichier par livre (`8.json` pour Ruth) : une liste de chapitres, et pour chacun la liste de ses versets : `[numéro, texte]`.

- **Version :** Louis Segond 1910, celle des enregistrements.
- **Source :** « French Holy Bible - Louis Segond », proposée au téléchargement par [WordProject](https://www.wordproject.org/download/bibles/index.htm) pour un usage hors connexion.
- **Ce qui change par rapport à la source :** seulement la typographie (apostrophes courbes, « œ », espaces insécables). Les mots ne changent pas, sauf une faute évidente (« Ne détruits pas », Psaumes 75:1).

Le texte est mis en cache avec l’application. Il se lit donc sans connexion, même pour un livre non téléchargé.

## Numéros des versets

Les enregistrements suivent le découpage des Bibles anglaises. La Segond compte parfois autrement : le titre d’un psaume y est le verset 1, et Lévitique 6 y commence à 5:20. La source donne ces numéros entre parenthèses, et l’application affiche toujours ceux de la Segond. Une référence partagée se retrouve donc dans une Bible imprimée.

Le script signale tout numéro qui ne suit pas le précédent. Il en reste douze, normaux : le titre manque dans la source pour les psaumes 4 à 9, 12, 18, 19, 34 et 69 (ils commencent au verset 2), et Ésaïe 63:19 est partagé entre deux enregistrements.

## Refaire l’import

1. Téléchargez le ZIP français depuis la page ci-dessus et extrayez-le.
2. Lancez `node scripts/import-text.mjs <dossier>`, où le dossier contient `01`, `02`… `66`.
3. Lancez `npm test` : les tests vérifient que tous les chapitres sont là, et quelques versets connus.

## Verset du jour et thèmes

Les versets sont choisis dans `src/data/themes.ts`, avec les numéros de la Segond. Après un changement, lancez `node scripts/build-passages.mjs` : il reprend leur texte dans `public/texte` et l’écrit dans `src/data/passages.json`. Les tests vérifient que les deux sont identiques.

Le verset du jour vient des mêmes listes, sans les plus longs. Il est choisi sur l’appareil d’après la date : tout le monde voit le même.

## Cartes à partager

`src/app/verseCard.ts` dessine l’image sur l’appareil (1080 × 1350). Un long passage réduit les lettres, puis allonge l’image : rien n’est jamais coupé. Aucun verset n’est envoyé à un serveur.
