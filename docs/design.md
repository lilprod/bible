# Design

## Principes

1. **L'image d'abord.** Chaque livre et chaque grand récit a son tableau. Il donne sa couleur à la page, à la barre de lecture et au lecteur.
2. **Une seule direction : clair-obscur chaud.** Scènes bibliques peintes, vitraux et manuscrits ; fonds profonds, or, rouge, bleu nuit. L'application est chrétienne : les images sont sobres et décentes, sans corps dénudé ni violence. Une image sans sujet biblique, ou trop pâle, n'entre pas. Détails dans `docs/images.md`.
3. **Une action principale par écran**, en bouton plein. Le reste est en contour ou en texte souligné.
4. **Dire ce qui va se passer** : « Télécharger, 19,8 Mo », « Supprimer Jean de cet appareil ? ».
5. **Un état = une forme et un mot**, jamais une couleur seule.
6. **Donner envie de revenir par l'utile** : reprise, plan, progression, chapitre du jour. Pas de série à ne pas casser, de relance ni de compte à rebours.

## Écrans

Quatre onglets, inspirés des applications de musique.

- **Accueil** : filtres, reprise, six accès rapides, verset du jour, plan, chapitre du jour, puis des rangées d'images qui défilent de côté.
- **Recherche** : un champ (livre, chapitre, récit ou thème), douze thèmes de versets et huit cartes de couleur, une par groupe de livres.
- **Bibliothèque** : les 66 livres en liste, avec les mêmes filtres.
- **Téléchargements**.

Le bouton du menu, en haut à gauche des onglets, ouvre un volet : stats d'écoute, récents, favoris et marque-pages, fil
d'actualités, préférences et confidentialité, aide, partage. Pas de compte : l'en-tête montre l'application, pas un profil.
Le fil réunit le chapitre du jour, les livres terminés et les nouveautés de `src/app/news.ts` ; ajouter une entrée en tête y
pose le repère « Nouveau ». Rien ne vient d'un serveur.

La barre de lecture flotte au-dessus des onglets. Le lecteur est toujours sombre, dans la couleur de l'image ;
« À propos » dépasse en bas pour montrer que la page continue.

## Logo

Une Bible fermée, vue de face, croix sur la couverture jaune, tranche blanche, fond noir. Sources : `public/icon.svg` et
`public/favicon.svg` (plus serré, pour 16 px). Fond plein jusqu'aux bords : le téléphone arrondit lui-même les coins, et des
coins transparents deviendraient blancs sur l'écran verrouillé.

## Images (`CoverArt`)

- Décoratives pour les lecteurs d'écran : le nom du livre ou du récit est toujours écrit à côté.
- `chapterCover(ref)` donne l'image du chapitre, sinon celle du livre. `tint` porte du texte blanc à 7:1.
- Un rond blanc avec le signe de lecture sur une image : la toucher lance le son. Sans lui, elle ouvre un livre.
- `data-theme="dark"` sur un élément le garde sombre dans le thème clair.

## Accent : jaune surligneur `#ffd02e`

C'est le geste de qui marque sa Bible. Il évite le bleu des interfaces courantes et le rouge, qu'on
lirait comme une erreur. Il a un seul sens, « vous êtes ici » (filtre choisi, chapitre ou livre en cours),
et porte toujours de l'encre noire (14,3:1). Seule exception, voulue : les versets que la personne surligne. Jamais en texte ni en décor.

L'utilisateur peut choisir une autre teinte de surligneur et forcer le thème (menu, Préférences, « Apparence »).
Les teintes sont dans `src/app/appearance.ts` ; un test impose 7:1 avec l'encre noire.

## Jetons (`src/styles/tokens.css`)

| Rôle | Variables |
|---|---|
| Fonds | `--bg`, `--surface`, `--surface-press`, `--raised` (feuilles) |
| Images | `--tint` (couleur de l'image), `--halo` (sa part en haut de page), `--chip` (filtres, accès rapides) |
| Encre | `--ink`, `--ink-2` (secondaire), `--on-ink` |
| Traits | `--line` (décor), `--line-strong` (contours de commandes) |
| Texte | `--text-s` 15 px, `-m` 17, `-l` 20, `-xl` 28, `-2xl` 32 à 48 |
| Espaces | `--s1` 4 px à `--s9` 112, marge `--gutter`, largeur `--page` |
| Rayons | `--r-s`, `--r-m`, `--r-l`, `--r-full` |
| Mouvement | `--fast` 200 ms, `--slow` 300 ms, à zéro si l'utilisateur réduit les animations |

Sombre par défaut. L'utilisateur peut choisir clair, ou suivre l'appareil (`<html>` sans `data-theme`).
Passage à la mise en page ordinateur : 56 rem.

## Page de présentation (`/presentation/`)

Elle reprend les jetons, la police et les tableaux de l'application. Un seul élément fort : la frise des 66 livres,
comme une étagère. Le curseur ouvre un livre, souligné du jaune « vous êtes ici », et on écoute son
premier chapitre. La barre du haut reste visible : quatre liens vers les parties (derrière un bouton sur téléphone) et
« Ouvrir l'application ». Les captures dans `public/presentation/` montrent l'application réelle : les refaire si un écran change.
`frise-*.webp` se compose de 66 bandes prises au milieu des images : la refaire si l'image d'un livre change.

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
- Ajouter `<meta name="theme-color">` : `#ffffff` en clair, `#121212` en sombre.
- Vocabulaire : « Télécharger », « Disponible hors ligne », « En ligne seulement », « Supprimer ». Pas de jargon ni de point d'exclamation.

Voir les maquettes : `npm run dev`, puis `/design.html`. Elles n'entrent pas dans le build.
