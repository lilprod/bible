# Bible audio

Lecteur web pour écouter la Bible en français (Louis Segond 1910), chapitre par chapitre.

Le site est statique : ouvrez `index.html` dans un navigateur, ou servez le dossier :

```bash
python3 -m http.server 8000
```

## Fonctions

- 66 livres et 1 189 chapitres
- passage automatique au chapitre suivant (désactivable)
- reprise là où l'écoute s'est arrêtée, mémorisée dans le navigateur
- vitesse de 0,8× à 2×, sauts de 15 secondes
- commandes sur l'écran verrouillé, selon l'appareil
- lien direct vers un chapitre : `index.html#43/3` ouvre Jean 3

## Fichiers

- `books.js` : livres, sections et nombre de chapitres
- `app.js` : lecteur
- `style.css`, `fonts/` : apparence (Alegreya, licence SIL OFL)

## Source audio

Les MP3 sont lus directement depuis [WordProject](https://www.wordproject.org/bibles/audio/07_french/index.htm), sans copie dans ce dépôt. Une connexion est donc nécessaire. Demandez l'accord de WordProject avant une mise en ligne publique.
