# Mettre l’application en ligne

Ce guide est pour le propriétaire du projet. Il explique comment publier l’application, héberger les MP3, et comment les mises à jour arrivent chez les utilisateurs.

Aucune étape de publication décrite ici n’a encore été essayée. Les réglages des plateformes (Vercel, Cloudflare) peuvent changer. Vérifiez chaque étape sur le tableau de bord, et notez ce qui ne correspond pas.

## Avant de commencer

Vous avez besoin :

- du dépôt du projet sur GitHub, ou une autre plateforme Git que Vercel ou Cloudflare sait lire ;
- un compte chez l’hébergeur choisi (Vercel ou Cloudflare) ;
- pour les MP3, un compte Cloudflare avec R2 activé. Le bucket `bible-audio` contient déjà les 1 189 fichiers, d’après [docs/architecture.md](architecture.md).

Ne mettez jamais d’identifiant de compte, de jeton, de mot de passe ou de clé secrète dans le dépôt. Gardez-les dans un gestionnaire de mots de passe. Les variables qui commencent par `VITE_` sont publiques : elles sont incluses dans l’application.

## Condition : HTTPS

L’application ne s’installe et ne fonctionne hors ligne que sur une adresse en `https://`. Vercel et Cloudflare Pages fournissent le HTTPS automatiquement. Une adresse en `http://` ne fonctionne pas, sauf sur votre propre ordinateur (`localhost`).

## Réglages de build communs

Les deux plateformes ont les mêmes réglages :

| Réglage | Valeur |
|---|---|
| Commande de build | `npm run build` |
| Dossier de sortie | `dist` |
| Version de Node | 22 (le projet demande Node 22 ou plus, voir `engines` dans `package.json`) |
| Installation | `npm ci` (souvent proposée par défaut) |
| Variable facultative | `VITE_AUDIO_BASE_URL` (voir ci-dessous) |

La variable `VITE_AUDIO_BASE_URL` est facultative. Si elle est vide, l’application utilise l’adresse définie dans `src/data/audio.ts`. Elle n’est lue qu’au moment de la compilation : après l’avoir changée, il faut relancer un déploiement.

## Page de présentation

Le build publie aussi une page de présentation à l’adresse `/presentation/`. C’est le lien à partager. L’application reste à l’adresse principale, donc les icônes déjà installées ne changent pas.

Quand l’application change de nom de domaine, remplacez l’ancienne adresse dans les lignes `og:url` et `og:image` de `presentation/index.html`. Sinon, l’aperçu du lien dans WhatsApp ou Facebook pointera vers l’ancien site.

## Compter les visites et les installations

Le comptage utilise Vercel Web Analytics, activé dans le projet Vercel (« Analytics »). Chez un autre hébergeur, il ne compte rien et l’application marche normalement.

| Adresse affichée | Ce qu’elle compte |
|---|---|
| `/presentation/` | Visites de la page de présentation |
| `/` | Ouvertures dans le navigateur |
| `/application` | Ouvertures depuis l’icône installée |
| `/installation` | Premières ouvertures depuis l’icône, soit à peu près une par installation |

Les ouvertures hors connexion ne sont pas comptées. Le code (`src/app/audience.ts`) retire la fin de l’adresse avant l’envoi : le livre ouvert ne part jamais. L’offre gratuite compte jusqu’à 50 000 événements par mois et garde un mois d’historique ; au-delà, le comptage se met en pause.

## Option 1 : Vercel

1. Connectez-vous à Vercel, puis choisissez « Add New » et « Project ».
2. Importez le dépôt Git du projet.
3. Vérifiez les réglages : commande de build `npm run build`, dossier de sortie `dist`. Vercel détecte souvent Vite et les remplit tout seul.
4. Dans les réglages du projet, choisissez Node.js 22 comme version.
5. Si besoin, ajoutez `VITE_AUDIO_BASE_URL` dans les variables d’environnement du projet.
6. Lancez le déploiement. Vercel donne une adresse en `.vercel.app`. Ouvrez-la sur un téléphone pour vérifier.

## Option 2 : Cloudflare Pages

1. Dans le tableau de bord Cloudflare, ouvrez Workers et Pages, puis créez une application Pages à partir du dépôt Git.
2. Réglez la commande de build sur `npm run build` et le dossier de sortie sur `dist`.
3. Pour la version de Node, ajoutez une variable d’environnement `NODE_VERSION` avec la valeur `22`.
4. Si besoin, ajoutez `VITE_AUDIO_BASE_URL` dans les variables de build.
5. Lancez le déploiement. Cloudflare donne une adresse en `.pages.dev`. Ouvrez-la sur un téléphone pour vérifier.

## Hébergement des MP3

L’application lit les MP3 depuis l’adresse `{VITE_AUDIO_BASE_URL}/{livre}/{chapitre}.mp3`. Le bucket R2 `bible-audio` suit cette organisation :

- un dossier par livre, nommé par son numéro, de 1 à 66 (la Genèse est le livre 1) ;
- un fichier par chapitre dans ce dossier. Par exemple, Genèse 1 est `1/1.mp3`.

### Règles CORS

Le téléchargement des livres passe par `fetch`, qui exige CORS. Aujourd’hui, le bucket accepte toutes les origines : rien à changer pour les essais. Pour limiter l’accès à votre site, ouvrez dans le bucket les réglages CORS (menu Paramètres du bucket dans R2) et donnez une règle de ce type :

```json
[
  {
    "AllowedOrigins": ["https://votre-site.exemple"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

- `AllowedOrigins` : l’adresse de votre site, avec `https://`, sans barre finale. Ajoutez aussi l’adresse `.vercel.app` ou `.pages.dev` le temps des essais. Retirez-les ensuite si vous ne les utilisez plus.
- `AllowedMethods` : seulement `GET` et `HEAD`.
- `ExposeHeaders` : `Content-Length`, `Content-Range` et `ETag`, pour que l’application vérifie la taille reçue.

Vérifiez les règles après enregistrement : un téléchargement depuis le site doit réussir.

### Adresse publique et domaine

L’adresse `r2.dev` du bucket est limitée en débit par Cloudflare. Elle sert aux essais seulement. Pour l’ouverture au public, rattachez un nom de domaine à votre bucket (réglages du bucket, domaine personnalisé), puis mettez cette adresse dans `VITE_AUDIO_BASE_URL` et relancez un déploiement.

Les MP3 sont servis avec un cache d’un an. Pour remplacer un fichier, changez son adresse ; sinon les utilisateurs gardent l’ancien. Si un MP3 change de taille, il faut relancer `scripts/measure-sizes.mjs` : voir « Intégrité » dans [docs/architecture.md](architecture.md).

## Comment les mises à jour arrivent

Chaque déploiement publie une nouvelle version de l’interface. Le fonctionnement, d’après `src/install/updates.ts` et [docs/architecture.md](architecture.md) :

1. Le navigateur de l’utilisateur vérifie s’il existe une nouvelle version, au plus une fois par heure, quand l’application revient au premier plan.
2. Si elle existe, il la télécharge en arrière-plan. Elle n’est pas appliquée toute seule.
3. L’utilisateur voit le message « Nouvelle version disponible » et un bouton « Mettre à jour ».
4. Le bouton est désactivé pendant la lecture. Il faut d’abord mettre en pause.
5. En touchant « Mettre à jour », la page se recharge une seule fois.

Les mises à jour ne touchent ni aux MP3 téléchargés, ni aux favoris, ni à la position d’écoute.

Un utilisateur qui n’ouvre pas l’application ne reçoit rien tant qu’il ne revient pas dessus.

## Rappel

- Ne mettez jamais de secret dans le dépôt, ni dans les fichiers, ni dans les variables `VITE_`.
- Après chaque changement de `VITE_AUDIO_BASE_URL`, relancez un déploiement.
- Testez sur un vrai téléphone après chaque mise en ligne.
