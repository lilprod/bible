# Architecture

Application web installable (PWA) qui lit la Bible audio en français sans connexion.

## Modules

| Dossier | Rôle | Sous-projet | Peut importer |
|---|---|---|---|
| `src/types/` | Contrats entre modules | 0 | rien |
| `src/data/` | Livres, chapitres, tailles, durées et adresses des MP3 | 1 | types |
| `src/ui/`, `src/styles/` | Design system, composants sans logique métier | 2 | types |
| `src/offline/` | File de téléchargement, stockage, service worker | 3 | types, data |
| `src/player/` | Lecture, reprise, minuterie, favoris | 4 | types, data |
| `src/screens/` | Écrans, navigation, assemblage des modules | 5 | tout |
| `src/install/`, `public/` | Manifeste, icônes, aide à l'installation | 6 | types, ui |
| `e2e/` | Tests de bout en bout | 7 | – |

`src/player` reçoit un `AudioStore` en paramètre et n'importe pas `src/offline` : les deux
se développent et se testent séparément. Les contrats de `src/types/` ne changent qu'avec
l'accord de l'architecte.

## Décisions

**MP3 dans IndexedDB, un Blob par chapitre.** OPFS a été écarté : les fichiers sont petits et
IndexedDB suffit, sans worker dédié. Une écriture est une transaction, donc un chapitre est
complet ou absent. La reprise se fait au chapitre : on ne garde pas de fichier partiel.

**Lecture par URL blob.** Le service worker n'intercepte pas les MP3. Cela évite de gérer
nous-mêmes les requêtes Range, exigées par Safari pour l'avance rapide.

**Lecture en ligne directe.** Un chapitre non téléchargé est lu par `<audio src>` depuis
`VITE_AUDIO_BASE_URL`, sans CORS. Le téléchargement utilise `fetch`, qui exige CORS.

**Le service worker ne gère que l'interface.** Une mise à jour ne touche donc ni aux MP3, ni
aux favoris, ni à la position. Elle s'applique après accord de l'utilisateur, jamais en pleine écoute.

**Intégrité.** La taille reçue est comparée à celle du catalogue. Un écart donne l'échec
`corrupt`, sans rien conserver. Si les MP3 changent, il faut relancer `scripts/measure-sizes.mjs`.

**Deux téléchargements simultanés au plus**, pour rester léger sur les réseaux lents.

## Hébergement des MP3

Le serveur de WordProject n'envoie pas CORS : l'application ne peut pas y télécharger. Il faut
un stockage à nous, qui envoie `Access-Control-Allow-Origin`, accepte Range et sert `audio/mpeg`.

WordProject propose aussi une archive ZIP par livre :
`https://www.wordproaudio.net/bibles/app/audio/7_{livre}.zip` (Genèse : 43,6 Mo). Elle n'envoie
pas CORS non plus, donc l'application ne peut pas la récupérer. Elle sert à remplir notre
hébergement en 66 fichiers au lieu de 1 189.

Contrôle des 66 archives le 28 décembre 2026 : les 1 189 chapitres y sont, aux tailles de
`src/data/sizes.json`, sauf Hébreux 1 (ré-encodé en ligne, à prendre à l'unité). L'archive
d'Ezéchiel contient un doublon à ignorer, `17 (1).mp3`.

Décision : copier les MP3 sur notre hébergement. Volume total : 1,52 Go (Ancien Testament
1,31 Go, Nouveau Testament 0,21 Go). Le débit varie selon les livres, de 24 à 96 kbit/s.
Cela dépasse le Go de GitHub Pages et de l'offre gratuite de Vercel Blob.

Fait le 28 décembre 2026 : les 1 189 MP3 sont dans le bucket Cloudflare R2 `bible-audio`, sous
`{livre}/{chapitre}.mp3`, avec CORS en lecture pour toutes les origines. Adresse de test :
`https://pub-70d9597688e2423aacf60186f4491bde.r2.dev` (débit limité par Cloudflare ; un nom de
domaine sera nécessaire pour la mise en ligne). Les fichiers sont servis avec un cache d'un an :
pour en corriger un, il faudra changer son adresse.

## Droits

Le 28 décembre 2026, le porteur du projet a indiqué avoir l'accord de WordProject. L'accord
écrit n'est pas dans ce dépôt. À vérifier avant la mise en ligne : qu'il couvre bien la copie
sur notre hébergement, le téléchargement par les utilisateurs et la mention de la source à afficher.

## Risques

| Risque | Réponse |
|---|---|
| iOS efface les données d'un site ouvert dans Safari sans être utilisé pendant 7 jours | Proposer l'installation avant le téléchargement, appeler `navigator.storage.persist()`, détecter les fichiers disparus et proposer de les reprendre |
| iOS suspend l'application en arrière-plan pendant un téléchargement | Reprise automatique à la réouverture, message demandant de garder l'écran ouvert |
| Lecture écran verrouillé et enchaînement sur iPhone | Un seul élément `<audio>`, source suivante préparée d'avance ; test obligatoire sur un vrai appareil |
| URL blob jamais libérées, mémoire saturée | Révoquer l'URL précédente à chaque changement de chapitre |
| Deux onglets ouverts téléchargent en double | Verrou `navigator.locks` sur la file |
| Alerte `npm audit` modérée dans `workbox-build` | Outil de compilation seulement, rien dans l'application livrée ; à mettre à jour dès qu'un correctif sort |
