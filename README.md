# Bible audio

Application web installable (PWA) pour écouter la Bible en français, version Louis Segond 1910. Elle fonctionne avec ou sans connexion : un livre téléchargé s’écoute ensuite hors ligne.

## Fonctions

- Écouter chapitre par chapitre, avec reprise là où l’on s’était arrêté.
- Télécharger un livre, ou toute la Bible, pour l’écouter sans connexion.
- Favoris (chapitres et livres), marque-pages avec note, versets surlignés.
- Verset du jour, et versets réunis par thème.
- Plan d’écoute : une portion par jour, avec suivi de l’avancement.
- Vitesse de lecture, minuterie, enchaînement automatique, thème clair ou sombre.
- Installation sur l’écran d’accueil d’un téléphone, d’une tablette ou d’un ordinateur.

Le guide pour les lecteurs est dans [docs/guide-utilisateur.md](docs/guide-utilisateur.md).

## Prérequis

- Node 22 ou plus récent (champ `engines` de `package.json`).
- npm, installé avec Node.

## Commandes

```bash
npm install        # installe les dépendances
npm run dev        # lance le serveur de développement
npm run check      # types, lint, tests, puis compilation
npm run e2e        # tests de bout en bout (Playwright)
npm run build      # compile dans le dossier dist/
```

`npm run e2e` utilise Chromium. Pour l’installer une première fois : `npx playwright install --with-deps chromium`.

## Structure de `src/`

- `app/` : état partagé, navigation, progression, plans d’écoute, favoris, marque-pages et versets surlignés, réglages de lecture, historique et statistiques d’écoute, nouveautés, apparence, comptage anonyme des ouvertures.
- `data/` : livres, chapitres, tailles, durées et adresses des MP3.
- `install/` : installation sur l’écran d’accueil, mises à jour de l’interface.
- `landing/` : page de présentation, servie à l’adresse `/presentation/` (texte dans `presentation/index.html`).
- `offline/` : téléchargements, stockage des MP3 dans le navigateur, reprise après coupure.
- `player/` : lecteur audio, reprise, minuterie, favoris.
- `screens/` : écrans de l’application et leur assemblage.
- `styles/` : couleurs, polices et styles généraux.
- `types/` : types partagés entre les modules.
- `ui/` : composants d’interface, sans logique métier.

Les tests unitaires sont à côté du code (`*.test.ts`). Les tests de bout en bout sont dans `e2e/`.

## Configuration

Variable facultative `VITE_AUDIO_BASE_URL` : adresse de la racine des MP3. Les fichiers sont attendus à `{VITE_AUDIO_BASE_URL}/{livre}/{chapitre}.mp3`. Si elle est vide, l’application utilise l’adresse définie dans [src/data/audio.ts](src/data/audio.ts). Cette valeur est publique : elle est incluse dans l’application compilée. Voir [.env.example](.env.example).

## Documentation

- [docs/architecture.md](docs/architecture.md) : modules, décisions techniques, hébergement des MP3, droits, risques.
- [docs/deploiement.md](docs/deploiement.md) : publier l’application et ses MP3.
- [docs/guide-utilisateur.md](docs/guide-utilisateur.md) : utiliser l’application, l’installer.
- [docs/essais-appareils.md](docs/essais-appareils.md) : essais à faire sur de vrais appareils.
- [docs/design.md](docs/design.md) : principes graphiques.
- [docs/images.md](docs/images.md) : provenance et crédits des images.

## Audio

Les enregistrements et le texte (voir [docs/texte.md](docs/texte.md)) sont ceux de [WordProject](https://www.wordproject.org/bibles/audio/07_french/index.htm), version française Louis Segond 1910.
