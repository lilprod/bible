# Design

## Principes

1. **Le texte et les données suffisent.** Noir, blanc, une police (Geist), beaucoup d'espace. Pas de carte, de dégradé ni d'image.
2. **Une action principale par écran**, en bouton plein. Le reste est en contour ou en texte souligné. Les commandes du lecteur sont à part.
3. **Dire ce qui va se passer** : « Télécharger, 19,8 Mo », « Supprimer Jean de cet appareil ? ».
4. **Un état = une forme et un mot**, jamais une couleur seule.

## Élément mémorable : le relief

Un trait par chapitre (hauteur : durée du chapitre), ou par livre pour la Bible entière (hauteur : nombre
de chapitres). Chaque livre a donc sa silhouette, qui remplace une couverture. Les hauteurs suivent
la racine carrée des valeurs, pour que les petits livres restent visibles.

- Le **jaune** marque l'endroit où l'on est. Sur l'étagère, il suit le livre choisi avec le doigt.
- Trait **plein** : sur l'appareil. Trait **atténué** : en ligne seulement. Sans `isReady`, tout est plein.
- Le relief n'est pas la forme d'onde du son et ne sert pas à avancer dans un chapitre : `SeekSlider` le fait.
- Il est muet pour les lecteurs d'écran. Écrire toujours l'information à côté.

## Accent : jaune surligneur `#ffd02e`

C'est le geste de qui marque sa Bible. Il évite le bleu des interfaces courantes et le rouge, qu'on
lirait comme une erreur. Il a un seul sens, « vous êtes ici », et porte toujours de l'encre noire
(14,3:1). Jamais en texte, en bouton ni en décor.

L'utilisateur peut choisir une autre teinte de surligneur et forcer le thème (Écouter, « Apparence »).
Les teintes sont dans `src/app/appearance.ts` ; un test impose 7:1 avec l'encre noire.

## Jetons (`src/styles/tokens.css`)

| Rôle | Variables |
|---|---|
| Fonds | `--bg`, `--surface`, `--surface-press`, `--raised` (feuilles) |
| Encre | `--ink`, `--ink-2` (secondaire), `--on-ink` |
| Traits | `--line` (décor), `--line-strong` (contours de commandes), `--quiet` (relief atténué) |
| Texte | `--text-s` 15 px, `-m` 17, `-l` 20, `-xl` 28, `-2xl` 32 à 48 ; `FitTitle` pour les grands titres |
| Espaces | `--s1` 4 px à `--s9` 112, marge `--gutter`, largeur `--page` |
| Rayons | `--r-s`, `--r-m`, `--r-l`, `--r-full` |
| Mouvement | `--fast` 200 ms, `--slow` 300 ms, à zéro si l'utilisateur réduit les animations |

Le thème suit le système. `data-theme="light"` ou `"dark"` sur `<html>` le force.
Passage à la mise en page ordinateur : 56 rem.

## Règles d'assemblage

- Importer `src/styles/index.css` une fois, puis les composants depuis `src/ui`. `src/ui/gallery/main.tsx` montre chaque écran assemblé.
- `AppShell` entoure tout. Le mini-lecteur est absent seulement avant la première écoute.
- `Player.open`, `play` et `retry` s'appellent directement dans le rappel du composant, sinon Safari bloque le son.
- `summarizeBook` donne l'état d'un livre. Mettre le livre en cours en tête de la liste des téléchargements.
- `ChapterGrid` appelle `onPlay` même pour un chapitre indisponible : afficher alors l'erreur `offline`.
- « Marquer » enregistre l'instant tout de suite ; la note vient après et reste facultative.
- Grille des chapitres : le signe dit s'il est sur l'appareil, le trait du bas dit qu'il est écouté.
- Un chapitre est écouté quand le son arrive à la fin, pas quand on y saute avec le curseur.
- Plan d'écoute : on montre la première portion non finie, jamais un retard.
- Tout ce qui se touche réagit aussitôt : fond `--surface-press` sans délai, puis fondu au relâchement.
- Sur téléphone, lecteur et feuilles montent du bas et se ferment en glissant (`swipe.ts`). Le bouton de fermeture reste toujours présent.
- Un message posé sur le lecteur (`Notice`) est court et se ferme toujours.
- Une suppression de MP3 passe toujours par `ConfirmDialog`.
- `sleepLeft` se calcule depuis `sleepAt`, en minutes arrondies vers le haut.
- Au changement d'écran, placer le focus sur `#contenu` et remonter en haut de page.
- Ajouter `<meta name="theme-color">` : `#ffffff` en clair, `#000000` en sombre.
- Vocabulaire : « Télécharger », « Disponible hors ligne », « En ligne seulement », « Supprimer ». Pas de jargon ni de point d'exclamation.

Voir les maquettes : `npm run dev`, puis `/design.html`. Elles n'entrent pas dans le build.
