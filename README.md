# CinéRoulette

**Qu'est-ce qu'on regarde ce soir ?** Un site statique qui tire au sort un film ou une série dans le catalogue public **Cinemeta**, avec filtres par genre, catalogue, année, note IMDb et durée.

Aucune installation, aucune clé d'API, aucun compte : tout tourne dans le navigateur.
Interface adaptée du template de cinéma **Halide** (8B, licence MIT).

`HTML` · `CSS` · `JavaScript` · sans dépendance · sans build · responsive · accessible

**En ligne : <https://cinroulette.netlify.app/>** · Dépôt : <https://github.com/anonyme-afk/Cin-Roulette>

---

## Sommaire

- [Aperçu](#aperçu)
- [Fonctionnalités](#fonctionnalités)
- [Captures d'écran](#captures-décran)
- [Démarrage rapide](#démarrage-rapide)
- [Comment ça marche](#comment-ça-marche)
- [Catalogues et filtres](#catalogues-et-filtres)
- [API Cinemeta](#api-cinemeta)
- [Structure du projet](#structure-du-projet)
- [Design : le template Halide](#design--le-template-halide)
- [Personnalisation](#personnalisation)
- [Référencement (Google)](#référencement-google)
- [Accessibilité et raccourcis](#accessibilité-et-raccourcis)
- [Compatibilité et limites](#compatibilité-et-limites)
- [Crédits et licences](#crédits-et-licences)

---

## Aperçu

![Résultat d'un tirage sur CinéRoulette](docs/screenshots/02-resultat.jpg)

---

## Fonctionnalités

- **Tirage au sort** dans trois catalogues Cinemeta : **Populaires**, **Nouveautés** (filtrables par année) et **À la une**.
- **Films ou séries** : les listes de genres s'adaptent (Téléréalité, Talk-show, Jeu pour les séries).
- **Genres multiples** en union : Action, Aventure, Animation, Biographie, Comédie, Policier, Documentaire, Drame, Famille, Fantastique, Histoire, Horreur, Mystère, Romance, Science-fiction, Sport, Thriller, Guerre, Western.
- **Filtres avancés** : note IMDb minimale, année minimale, durée maximale (par film ou par épisode), exclusion des titres déjà vus.
- **Fiche complète** : fond large, affiche, note, année, durée, genres, synopsis, réalisation et casting, statut pour les séries.
- **Bande-annonce** intégrée (YouTube en mode confidentialité renforcée) et **lien IMDb**.
- **Ma liste** (« À voir ») et **Déjà vus** : compteurs, stockage local, modale à onglets.
- **Tirages récents** : les 12 derniers tirages, bouton « Revoir » pour recharger une fiche.
- **Roulette animée plein écran** : une porte de projection à bandes perforées où défilent les affiches.
- **États soignés** : chargement, erreur réseau avec « Réessayer », filtres trop stricts avec « Élargir les filtres », toasts.
- **Raccourci clavier** `R` pour relancer un tirage.
- **Responsive** de 320 px à 1440 px et au-delà, **accessible** au clavier, respecte `prefers-reduced-motion`.

---

## Captures d'écran

Toutes les captures ont été prises sur le site réel (Chrome, 1440 × 900 sur ordinateur, 390 × 844 sur mobile) et sont rangées dans `docs/screenshots/` : GitHub les affiche directement, aucune image n'est encodée dans ce fichier.

### 1. Accueil — la séance avant le tirage

![Accueil de CinéRoulette](docs/screenshots/01-accueil.jpg)

### 2. Résultat d'un tirage

Titre, méta-pastilles (type, année, durée, note IMDb, genres), fond large en noir et blanc, affiche couleur inclinée, trois tuiles : note, infos, « Un autre film ».

![Résultat d'un tirage](docs/screenshots/02-resultat.jpg)

### 3. La roulette plein écran

La porte de projection : bandes perforées et fenêtre d'affiche qui défile jusqu'au tirage.

![Roulette plein écran](docs/screenshots/03-roulette.jpg)

### 4. Vos critères

Type, catalogue, genres, affinage (note, année, durée, déjà vus), actions — avec l'affiche du tirage en fenêtre inclinée collante.

![Section Vos critères](docs/screenshots/04-criteres.jpg)

### 5. Tirages récents et comment ça marche

Les tirages sont conservés sous forme de notes blanches inclinées ; « Revoir » recharge la fiche.

![Tirages récents et comment ça marche](docs/screenshots/05-tirages.jpg)

### 6. Pied de page

Mot-symbole géant, liens, crédits et bande perforée.

![Pied de page](docs/screenshots/06-footer.jpg)

### 7. Ma liste

Modale à onglets « À voir » / « Déjà vus » avec vignettes, note et actions.

![Ma liste](docs/screenshots/07-liste.jpg)

### 8. Mobile

| Accueil | Menu plein écran | Résultat |
| --- | --- | --- |
| ![Accueil mobile](docs/screenshots/08-mobile-accueil.jpg) | ![Menu mobile](docs/screenshots/09-mobile-menu.jpg) | ![Résultat mobile](docs/screenshots/10-mobile-resultat.jpg) |

---

## Démarrage rapide

### Option 1 — le plus simple

Double-cliquez sur `index.html`. Le site s'ouvre dans votre navigateur et interroge directement Cinemeta.

### Option 2 — serveur local (recommandé)

```bash
cd "C:/Users/naneg/Archives/aléatoire"
python -m http.server 8090
```

Puis ouvrez **<http://localhost:8090>**.

> Le port 8080 est souvent déjà occupé : 8090 est utilisé ici par défaut. Pour changer de port, remplacez simplement `8090` par la valeur de votre choix (8081, 8000, 5500…).

### Option 3 — en ligne

Le site est déjà publié sur Netlify : **<https://cinroulette.netlify.app/>**.

Chaque `git push` sur la branche `main` du dépôt GitHub redéploie automatiquement cette adresse (Netlify + `netlify.toml`).

### Mise en ligne

Déposez le dossier tel quel sur Netlify, Vercel, GitHub Pages, Cloudflare Pages ou n'importe quel hébergement statique. Aucune configuration n'est nécessaire : `netlify.toml` décrit déjà le déploiement (publication à la racine, sans build).

> Une connexion Internet est requise : la roulette interroge l'API Cinemeta et charge les affiches depuis Metahub. Les polices, elles, sont auto-hébergées dans `assets/fonts/` : aucun appel à Google Fonts au chargement.

---

## Comment ça marche

1. **Réglez vos envies** — films ou séries, un genre ou plusieurs, une note minimale, une durée maximale, une année.
2. **Lancez la roulette** — elle explore le catalogue Cinemeta, filtre côté client, puis tire un titre au hasard.
3. **Regardez** — affiche, synopsis, casting, bande-annonce et lien IMDb sont réunis. Gardez le titre dans « À voir » ou marquez-le « Déjà vu ».

---

## Catalogues et filtres

| Catalogue (id Cinemeta) | Nom affiché | Contenu | Filtres disponibles |
| --- | --- | --- | --- |
| `top` | Populaires | Titres les plus populaires du moment | genres, note, année, durée, déjà vus |
| `year` | Nouveautés | Ajouts récents | **année de sortie** (à la place des genres), note, durée, déjà vus |
| `imdbRating` | À la une | Catalogue « Featured » de Cinemeta | genres, note, année, durée, déjà vus |

- **Genres multiples** : la sélection est une **union** (un titre correspond s'il possède au moins un des genres cochés). Le filtre genre du serveur étant parfois approximatif, la correspondance est revérifiée côté client.
- **Année** : en mode Nouveautés, la liste des années vient du manifest Cinemeta ; le filtre « Année minimale » reste disponible dans « Affinage ».
- **Durée** : par film, ou par épisode pour les séries.
- **Déjà vus** : les titres marqués « Déjà vu » sont exclus des tirages tant que l'option est active.

---

## API Cinemeta

Base : `https://v3-cinemeta.strem.io` (redirige vers le CDN `cinemeta-catalogs.strem.io`, CORS ouvert `*`).

| Usage | Requête |
| --- | --- |
| Manifest (catalogues et genres à jour) | `/manifest.json` |
| Catalogue simple | `/catalog/{movie\|series}/top.json` |
| Catalogue par genre | `/catalog/{movie\|series}/top/genre=Action.json` |
| Pagination | `/catalog/{movie\|series}/top/skip=50.json` |
| Genre + pagination | `/catalog/{movie\|series}/top/genre=Action&skip=100.json` |
| Nouveautés par année | `/catalog/{movie\|series}/year/genre=2024.json` |
| Catalogue « À la une » | `/catalog/{movie\|series}/imdbRating.json` |

Images :

- affiches : `https://images.metahub.space/poster/{small|medium|large}/{imdb_id}/img`
- fonds : `https://images.metahub.space/background/{medium|large}/{imdb_id}/img`

**Fonctionnement du tirage.** Chaque tirage pioche une page au hasard dans la plage du catalogue (jusqu'à `skip=1550` pour les films, `400` pour les séries ; 50 titres par page), met les résultats en cache en mémoire pour la session, puis filtre côté client. Les tirages suivants rafraîchissent une page en arrière-plan sans bloquer. Un pool est créé par couple type / catalogue / genre (6 pools amorcés au maximum par tirage).

---

## Structure du projet

```
.
├── index.html                  Page unique : structure, sprite d'icônes SVG, textes, JSON-LD
├── 404.html                    Page « introuvable » servie automatiquement par Netlify
├── robots.txt                  Autorisations d'exploration + adresse du sitemap
├── sitemap.xml                 Plan du site (page d'accueil + image de partage)
├── manifest.webmanifest        Manifest PWA : nom, icônes, couleurs, mode plein écran
├── favicon.ico                 Copie à la racine (emplacement que Google explore en priorité)
├── netlify.toml                Déploiement Netlify : publication, cache, en-têtes, redirection
├── assets/
│   ├── styles.css              Design Halide adapté : tokens, atomes m-*, sections, responsive
│   ├── app.js                  Logique : Cinemeta, filtres, tirage, listes, modales, historique
│   ├── favicon.svg             Étoile lavande sur fond nuit (vectoriel)
│   ├── og-image.jpg            Image de partage 1200 × 630 (Open Graph, Twitter, Google)
│   ├── fonts/                  Polices auto-hébergées (WOFF2, sous-ensembles latin et latin-ext)
│   │   ├── tiktok-sans-latin.woff2 / tiktok-sans-latin-ext.woff2
│   │   └── host-grotesk-latin.woff2 / host-grotesk-latin-ext.woff2
│   └── icons/
│       ├── favicon.ico         Favicon multi-tailles (16, 32, 48)
│       ├── favicon-16.png / favicon-32.png / favicon-48.png
│       ├── apple-touch-icon.png  180 × 180 (écran d'accueil iOS)
│       ├── icon-192.png / icon-512.png  Icônes PWA
│       └── icon-maskable-512.png  Icône maskable Android
├── docs/
│   └── screenshots/            10 captures d'écran utilisées par ce README
│       ├── 01-accueil.jpg
│       ├── 02-resultat.jpg
│       ├── 03-roulette.jpg
│       ├── 04-criteres.jpg
│       ├── 05-tirages.jpg
│       ├── 06-footer.jpg
│       ├── 07-liste.jpg
│       ├── 08-mobile-accueil.jpg
│       ├── 09-mobile-menu.jpg
│       └── 10-mobile-resultat.jpg
├── LICENSE-Halide.txt          Licence MIT du template d'origine
└── README.md                   Ce fichier
```

---

## Design : le template Halide

L'interface est l'adaptation du template **Halide**, un template de site de cinéma indépendant publié par **8B** sous licence MIT :

- Présentation : <https://8b.com/templates/halide/>
- Source : <https://github.com/8bsite/movie-theater-website-template>
- Licence : `LICENSE-Halide.txt` — la notice de copyright est conservée dans l'en-tête de `index.html` et créditée dans le pied de page.

### Palette et typographie

| Token | Valeur | Rôle |
| --- | --- | --- |
| `--color-1` | `#121214` | Fond de page, texte sur blanc / menthe / lavande |
| `--color-2` | `#ffffff` | Barre de nav, tuiles blanches, texte sur fond sombre |
| `--color-3` | `#b8a4f7` | Lavande : boutons principaux, tuiles, focus, puces actives |
| `--color-4` | `#8cf2e6` | Menthe : tuiles d'information |
| `--color-5` | `#222226` | Cadre de la porte de projection, bandes perforées |
| `--color-6` | `#a9a9b3` | Texte secondaire sur fond sombre |
| `--color-7` | `#55555e` | Texte secondaire sur blanc, menthe et lavande |
| `--font-1` | TikTok Sans (500-600, 150 %) | Titres, chiffres, pastilles |
| `--font-2` | Host Grotesk (400-600) | Texte courant, boutons, formulaires |
| `--radius-1/2/3` | 30 px / 22 px / 999 px | Grandes surfaces / tuiles / pilules |

### Correspondance template → CinéRoulette

| Élément du template | Adaptation |
| --- | --- |
| Section d'ouverture « ce soir » : titre géant, pastilles, grande fenêtre, trois tuiles (menthe, blanche, lavande) | La séance : titre du film tiré, méta-pastilles, fond large en noir et blanc, affiche couleur inclinée, tuiles note / infos / « Un autre film » |
| Tuiles sombres `m-surface-3` en grille | Les filtres : Type, Catalogue, Genres, Affinage, Actions |
| Fenêtre photo collante inclinée en perspective (`m-window`) | Fenêtre d'ouverture + affiche collante de la section critères |
| Bandes perforées (`m-perf`, `m-perf-2`) | Séparateurs de sections, pied de page, porte de projection de la roulette |
| Notes blanches inclinées | Tirages récents (affiche, titre, méta, bouton « Revoir ») |
| Boutons à balayage incliné (`m-btn`, `m-btn-2`) | Tous les boutons d'action |
| Barre de navigation blanche flottante + menu mobile plein écran | Liens de sections, compteurs « Ma liste » / « Déjà vus », CTA « Lancer la roulette » |
| Mot-symbole géant en pied de page | « CinéRoulette » pleine largeur |
| Roulette plein écran | La porte de projection : colonnes perforées + fenêtre d'affiche qui défile |

---

## Personnalisation

Tout est regroupé en haut de `assets/styles.css` et `assets/app.js`.

| Réglage | Où | Défaut |
| --- | --- | --- |
| Couleurs, polices, rayons | `:root` dans `assets/styles.css` (`--color-*`, `--font-*`, `--radius-*`) | palette Halide |
| Profondeur d'exploration | `MAX_SKIP` dans `assets/app.js` | `{ movie: 1550, series: 400 }` |
| Durée de la roulette | `ROULETTE_MS` | `1650` ms |
| Taille de l'historique | `HISTORY_MAX` | `12` |
| Traductions des genres | `GENRE_FR` | français |
| Notes des catalogues et types | `CATALOG_NOTE`, `TYPE_NOTE` | français |
| Textes des tuiles et états | `renderIdle`, `renderLoading`, `renderStatus`, `renderResult` | français |
| Clés de stockage local | `STORAGE_KEYS` (`cineroulette.v1.*`) | — |

> Les grandes valeurs de `MAX_SKIP` peuvent ralentir le chargement côté Cinemeta : les pages profondes sont plus lentes que les premières.

---

## Référencement (Google)

Tout ce que les robots de Google attendent pour indexer et proposer le site est en place.

### Fichiers et balises fournis

| Élément | Rôle |
| --- | --- |
| `robots.txt` | Autorise tous les robots (`Allow: /`) et pointe vers le sitemap |
| `sitemap.xml` | Plan du site avec `lastmod`, priorité et image de partage |
| `index.html` — `<title>` | « CinéRoulette — Quel film regarder ce soir ? Tirage au sort gratuit » |
| `<meta name="description">` | Description riche en mots-clés (film au hasard, genre, note IMDb, gratuit) |
| `<meta name="robots">` | `index, follow, max-image-preview:large, max-snippet:-1` |
| `<link rel="canonical">` | Adresse officielle `https://cinroulette.netlify.app/` |
| `hreflang` | `fr` et `x-default` |
| Open Graph | `og:title`, `og:description`, `og:image` 1200 × 630, `og:locale`, `og:site_name` |
| Twitter Card | `summary_large_image` avec image et texte alternatif |
| JSON-LD (schema.org) | `WebSite`, `Organization`, `WebApplication` (gratuite, `Offer` à 0 €) et `FAQPage` (7 questions) |
| Section FAQ visible | 7 questions/réponses en `<details>` : contenu texte indexable, aligné sur le JSON-LD |
| Favicons et manifest | `/favicon.ico` à la racine, PNG 16/32/48, SVG, `apple-touch-icon`, icônes 192/512/maskable, `manifest.webmanifest` |
| Polices auto-hébergées | TikTok Sans et Host Grotesk en WOFF2 local + `preload` des deux fichiers latins : plus de flash de police ni de requête vers Google Fonts |
| `404.html` | Page d'erreur personnalisée servie par Netlify (`noindex, follow`) |
| `<noscript>` | Message lisible sans JavaScript |
| En-têtes Netlify | Cache, types MIME du sitemap/manifest, `X-Content-Type-Options`, `Referrer-Policy` |

### Nom affiché et favicon dans les résultats Google

- **Favicon** : Google l'affiche après avoir réexploré la page d'accueil. Le site expose désormais `/favicon.ico` à la racine, un PNG 48 × 48 et un SVG. Pour accélérer : Search Console → **Inspection de l'URL** → `https://cinroulette.netlify.app/` → **Demander une indexation** (une fois le quota du jour revenu). Comptez quelques jours.
- **Nom du site** : sur une adresse gratuite en `*.netlify.app`, Google affiche souvent « Netlify » (le domaine parent) au lieu de « CinéRoulette ». Les signaux sont pourtant en place (`WebSite.name` en JSON-LD, `og:site_name`, `application-name`). Pour reprendre la main de façon fiable, la seule solution est un **nom de domaine personnalisé** (par exemple `cinroulette.fr`, quelques euros par an) : Netlify → **Domain management** → **Add a domain**, puis rediriger `cinroulette.netlify.app` vers ce domaine et mettre à jour `canonical`, `og:url`, `sitemap.xml` et `robots.txt`.

### Après le déploiement : déclarer le site à Google (2 minutes)

1. Ouvrez **<https://search.google.com/search-console>** et connectez-vous avec votre compte Google.
2. Cliquez sur **Ajouter une propriété** → choisissez **Préfixe d'URL** → saisissez `https://cinroulette.netlify.app/` → **Continuer**.
3. Validation : le plus simple est **Balise HTML**. Google affiche une ligne du type `<meta name="google-site-verification" content="…" />`. Copiez-la (ou juste la valeur) et demandez-moi de l'ajouter dans `index.html` : je la pousse, Netlify redéploie, puis cliquez sur **Vérifier**.
   - Alternative sans code : **DNS** → Netlify → **Domain management** → **DNS** → ajoutez l'enregistrement TXT fourni par Google.
4. Dans la Search Console, menu **Indexation → Sitemaps** → saisissez `sitemap.xml` → **Envoyer**.
5. Menu **Indexation → Pages** : après quelques heures à quelques jours, l'adresse passe en « Indexée ».
6. Pour demander l'indexation tout de suite : **Inspection de l'URL** → collez `https://cinroulette.netlify.app/` → **Demander une indexation**.
7. Recommandé : dans **Paramètres → Crawl → robots.txt**, vérifiez que Google lit bien le fichier.

> Google met généralement de quelques heures à quelques semaines pour proposer un nouveau site. Les données structurées `FAQPage` et `WebApplication` peuvent afficher des résultats enrichis. Pour suivre les performances : **Performances → Résultats de recherche** (requêtes, clics, impressions).

---

## Accessibilité et raccourcis

- **Clavier** : groupes radio (Films/Séries, catalogues) parcourables aux flèches ; piège de focus dans les modales et le menu ; `Échap` ferme modale ou menu ; `R` relance un tirage (hors champs de saisie).
- **ARIA** : `role="radiogroup"`, `aria-checked`, `aria-pressed`, `aria-live` pour les compteurs et la réserve, `role="dialog"` + `aria-modal`, libellés des boutons icônes.
- **Focus visible** : contour lavande sur fond sombre, encre sur les surfaces claires.
- **Mouvement réduit** : la roulette animée est sautée et les transitions sont neutralisées avec `prefers-reduced-motion: reduce`.
- **Contrastes** : texte blanc sur `#121214`, encre `#121214` sur blanc, menthe et lavande.

---

## Compatibilité et limites

- **Navigateurs** : Chrome, Edge, Firefox et Safari récents (fetch, `AbortController`, `aspect-ratio`, `color-mix()`). En cas de fonctionnalité non supportée, le site reste lisible mais certains effets (transitions, perspective) sont simplifiés.
- **Hors ligne** : sans réseau, l'état « Connexion impossible » s'affiche avec un bouton « Réessayer » ; un tirage déjà affiché est conservé si le re-tirage échoue (simple toast).
- **Stockage** : listes, réglages et historique vivent dans `localStorage` (navigation privée : non persistés).
- **Bande-annonce** : le bouton n'apparaît que si Cinemeta fournit un identifiant de vidéo.
- **Filtres très stricts** : si aucun titre ne correspond dans la réserve explorée, l'état vide propose « Élargir les filtres ».
- **Cinemeta** : service public tiers, sans garantie de disponibilité ; le filtre genre du serveur est approximatif et revérifié côté client.

---

## Crédits et licences

- **Template** : Halide par [8B](https://8b.com/), licence MIT (`LICENSE-Halide.txt`).
- **Données et métadonnées** : addon public [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) (Stremio).
- **Affiches et fonds** : Metahub (`images.metahub.space`).
- **Icônes** : [Lucide](https://lucide.dev), licence ISC (SVG intégrés dans `index.html`).
- **Polices** : TikTok Sans et Host Grotesk (Google Fonts, SIL Open Font License), auto-hébergées dans `assets/fonts/`.
- **Bandes-annonces** : intégration YouTube nocookie à partir des identifiants fournis par Cinemeta.
- **Captures d'écran et image de partage (`assets/og-image.jpg`)** : réalisées sur le site, avec des affiches et fonds fournis par Cinemeta / Metahub.

Site indépendant, sans affiliation avec Stremio, IMDb ou YouTube.

---

## Licence

Le template Halide reste sous licence MIT (voir `LICENSE-Halide.txt`). Le reste du code de CinéRoulette peut être réutilisé et modifié librement.
