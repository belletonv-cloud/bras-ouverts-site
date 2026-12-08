# La P'tite Boutik Solidaire

Site de la boutique solidaire de l'association Bras Ouverts (Morlaix) : Vue 3 + Vite, données dans Firebase Firestore, photos stockées par un Worker Cloudflare.

## Organisation

| Élément | Rôle |
|---|---|
| `src/App.vue`, `src/components/` | Site public (accueil, calendrier, horaires, galeries, contact…) |
| `src/components/AdminPanel.vue` | Administration, à l'adresse `/admin` (connexion Google). Un compte non autorisé peut « Demander l'accès » : la demande part par le site Bras Ouverts (`/api/demande-acces`) à l'adresse du formulaire de contact, avec un lien `/boutik/admin?ajouter=…` qui préremplit l'onglet Admins |
| `src/components/GalleryTeaser.vue` | Aperçu de la galerie sur l'accueil ; la galerie complète est sur sa propre page, `/boutik/galerie` |
| `src/components/AdminCalendar.vue` | Calendrier de l'admin : fermer, rouvrir, ouvrir exceptionnellement un jour |
| `src/composables/openingDates.js` | Calcul des dates d'ouverture, partagé par le site et l'admin |
| `src/composables/photoGallery.js` | Règle unique « Boutique » / « Articles » pour les photos |
| `src/composables/useAutoSave.js` | Enregistrement automatique dans l'admin |
| `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` | Application installable (PWA) : icône sur l'écran d'accueil, secours hors connexion |
| `worker/` | Worker `petite-boutik-storage` : envoi, lecture, suppression des photos, suggestions IA |
| `firestore.rules` | Règles d'accès Firestore de référence (à coller dans la console Firebase) |

Données Firestore : `config/*` (horaires, textes, actualité, blocs, galeries), `fermetures`, `ouvertures_exceptionnelles`, `photos`, `admins` (un document par admin, identifiant = adresse e-mail en minuscules).

## Hébergement

La boutique fait partie du dépôt du site Bras Ouverts (`belletonv-cloud/bras-ouverts-site`) et du même projet Cloudflare Pages : voir le `README.md` à la racine. `npm run build` (à la racine) construit le site puis la boutique, servie sous `/boutik/`.

- **Photos et suggestions IA** : `functions/boutik/stockage/[[path]].js` (racine du dépôt) sert le code de `worker/src/index.js` sous `/boutik/stockage/…`, avec les liaisons du projet Pages `PETITE_BOUTIK_IMAGES` (KV) et `AI` (Workers AI). Le dossier `worker/` peut encore être déployé seul comme Worker (`cd worker && npx wrangler deploy`) : les anciennes photos ont l'adresse `petite-boutik-storage.belletonv.workers.dev`.
- **Règles Firestore** : elles ne sont pas déployées automatiquement. Après une modification de `firestore.rules`, copiez son contenu dans la console Firebase (Firestore Database → Règles → Publier).

## Photos et quota Cloudflare

Chaque photo est servie par `/boutik/stockage` (ou, pour les anciennes, par le Worker `petite-boutik-storage`) : chaque demande compte dans les 100 000 appels gratuits par jour **du compte entier** (sites Bras Ouverts et Cieux Ouverts compris). Donc :
- les photos sont allégées dans le navigateur avant l'envoi (`src/allegerImage.js` : 2000 px au plus, JPEG 82 %, WebP pour les photos détourées) ; les photos plus anciennes s'allègent une fois avec le bouton « Alléger les photos » de l'admin (onglet Galerie, dans `/boutik/admin`) ;
- la galerie ne précharge que la photo suivante du diaporama ; les photos d'origine ne sont demandées qu'en vue agrandie ;
- les pages publiques ne chargent jamais `vendor-admin` (outil de détourage, ~880 Ko) : contrôlé au build par `scripts/check-chunks.js`.

## Application installable (PWA)

Le site peut être ajouté à l'écran d'accueil (Android : « Installer l'application » dans le menu de Chrome ; iPhone : Partager → « Sur l'écran d'accueil »). Le service worker `public/sw.js` demande toujours les pages au réseau d'abord, donc le contenu reste à jour ; le cache ne sert que sans connexion. Les données (Firestore) et les photos (Worker) ne passent jamais par lui, et l'admin n'est pas concerné. Si le comportement du cache doit changer, augmenter `VERSION` dans `sw.js`.

## Sécurité

- Le site public ne fait que lire. Toute écriture (Firestore ou Worker) exige un admin connecté avec Google.
- Le Worker vérifie le jeton Firebase (signature, projet, expiration), puis l'existence de `admins/<email>`. Seule la lecture des images `/files/...` est publique.
- Une nouvelle collection Firestore doit être ajoutée dans `firestore.rules`, sinon elle est refusée.

## Garde-fous et sauvegarde

- `npm run build` vérifie ensuite la taille des fichiers (`scripts/check-dist-size.js`) : alerte au-delà de 22 Mio, échec au-delà de 25 Mio, la limite de Cloudflare Pages.
- Admin → onglet Admins → **Télécharger une sauvegarde** : export JSON de toutes les collections Firestore.
- Référencement : `public/robots.txt`, `public/sitemap.xml`, et la fiche « commerce local » (`index.html`, `#ld-business`), complétée par les prochaines dates d'ouverture (`src/composables/useLocalBusinessJsonLd.js`).

## Travailler en local

```sh
npm install
npm run dev      # http://localhost:5173
npm run build
npm test         # tests Playwright
```

Le mode d'emploi pour les bénévoles est tenu à part : https://claude.ai/artifact/HL3fgE2r8yYTBAmwoxUCxZ

## Adresse : sous /boutik/

Le site est servi sous `/boutik/` (`vite.config.js` → `base`, sortie `dist/boutik/`), à côté du site de l'association, dans le même dépôt et le même projet Cloudflare Pages.

- Toute adresse « /… » écrite en dur ou enregistrée en base passe par `chemin()` (`src/chemin.js`).
- En-tête commun avec le site de l'association (`src/components/SiteMenu.vue`) : logo Bras Ouverts + « La P'tite Boutik Solidaire », menu lu dans `/menu.json` du site Bras Ouverts (menu par défaut si absent), bouton de thème clair/sombre. Le thème est mémorisé sous `bras-ouverts-theme`, posé avant l'affichage par `index.html` ; couleurs sombres dans `src/style.css` (`html.site`). L'admin reste toujours en clair. La ligne des rubriques souligne celle qui est à l'écran ; « Accueil » remonte en haut de la page.
- Chargement : sur le site public, Firestore garde ses données dans le navigateur (`src/firebase.js`, cache persistant) et `App.vue` ne révèle le contenu (fondu) qu'une fois rubriques, textes et actualité arrivés (1,5 s au plus).
- Après le build, `scripts/racine.js` copie `dist/boutik` dans le `dist/` du site (racine du dépôt) et ajoute `racine/_headers` et `racine/_redirects` à la fin de ceux du site. Rien de la boutique n'est posé à la racine du domaine.
- Le jour où `brasouverts.bzh` est branché : l'ajouter dans Firebase → Authentication → Authorized domains (connexion à l'admin) (`ALLOWED_ORIGINS` de `worker/src/index.js` l'accepte déjà).
