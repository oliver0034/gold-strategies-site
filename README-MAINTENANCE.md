# gold-strategies.com — maintenance du site

Ce dossier **est** le site en production. Il n'y a pas d'étape de build ici :
`git push origin main` déploie directement sur Hostinger (déploiement Git natif,
mise en ligne en ~30 s).

- Repo : https://github.com/oliver0034/gold-strategies-site — branche `main`
- Serveur local : `.claude/launch.json` → configuration `site-gold-strategies`
  (python3 http.server sur le port 8642, racine `refonte/`)

---

## 1. Deux chartes coexistent

| Zone | Pages | Feuille de style | Origine |
|---|---|---|---|
| **Astro** | `/` + les 9 pages du menu (`a-propos`, `analyses`, `capital-finance-prop-firm`, `communaute`, `complement-revenu`, `formation`, `methode`, `resultats`, `trading-de-lor`) | `_astro/gold.*.css` (build hashé) | refonte du 25/07/2026 |
| **Legacy** | `/blog/` + les ~80 articles + `contact`, `mentions-legales`, `disclaimer-risque`, `politique-conflits-interets`, `augmenter-pouvoir-achat` | `assets/style.css` | site d'origine |

**Le blog reste volontairement en charte legacy** : migrer 80 articles n'apporterait
rien de mesurable pour un coût élevé. Un nouvel article se rédige donc dans la charte
legacy (voir §4).

### ⚠ Les sources Astro ne sont pas dans ce repo

Ce qui est committé, c'est **le résultat du build** (HTML minifié + `_astro/`). Il n'y a
pas d'`astro.config.*` ni de `Layout.astro` sur le Mac : les sources vivent ailleurs
(session Cowork). Conséquence directe :

> **Tout rebuild Astro écrase les 10 pages ci-dessus et supprime les correctifs du §2.**
> Après un rebuild, relire ce fichier et réappliquer les correctifs.

---

## 2. Correctifs appliqués par-dessus le build Astro

Trois fichiers non générés par Astro, donc jamais écrasés :

- `assets/site-fixes.css`
- `assets/nav-mobile.js`
- `assets/site-fixes.js` — **ajouté à `apply-fixes.py` le 18/08/2026.** Il était référencé
  par le build sans être géré par le script : un rebuild le faisait sauter en silence,
  emportant le spotlight des cartes Solutions et le tracé de la section `#preuve`.

Ils sont référencés dans les 10 pages Astro (`<link>` avant `</head>`,
`<script defer>` avant `</body>`). C'est **cette référence** qu'un rebuild fait sauter.

### Ce qu'ils corrigent

1. **Navigation mobile absente.** Le build masque `.navlinks` sous 1180px sans fournir
   de bouton burger : plus aucune navigation possible sur mobile et tablette.
   `nav-mobile.js` reconstruit un menu à partir des liens déjà présents dans le DOM
   (il suit donc automatiquement les changements de menu côté Astro).
2. **Vignettes rognées.** `.tile-img` était en ratio 820/462 alors que les bannières
   d'articles sont en 40/21 (1600×840, 1200×630) : les bords étaient coupés, donc le
   titre incrusté dans la bannière aussi.
3. **Menu déroulant « Services »** (`DROPDOWN` dans `apply-fixes.py`). Le build sert un
   menu figé — ni Guide XAUUSD, ni Cours du XAUUSD, aucun groupe. La liste vit désormais
   dans le script, qui régénère le panneau des pages Astro. Le menu des pages **legacy**
   est dans leur HTML : le modifier demande une passe sur les 105 pages (voir le commit
   `e39f8af` du 26/08/2026), plus la liste de secours codée dans `assets/main.js`.
   Le vide entre le bouton et le panneau se franchit grâce à un pseudo-élément posé sur
   le **parent** (`.nav-dropdown` / `li.nav-dd`) : sur le panneau, `overflow-y:auto` le rogne.

4. **Retouches de texte SEO** (`TEXT_PATCHES` dans `apply-fixes.py`). Un rebuild réécrit
   aussi le **contenu** des pages, pas seulement les balises de ressources : une
   correction de `title`, de `h1` ou de meta faite à la main disparaît en silence.
   Aujourd'hui une seule entrée — `formation/index.html`, retitrée sur « or » et
   « XAUUSD » le 11/08/2026 (page 10 du backlog de `plan-editorial-seo.md` : la page est
   à 100 % une formation sur l'or et aucun des deux mots n'apparaissait dans son title,
   son H1 ni sa meta). Toute future correction SEO sur une page Astro **doit** passer par
   cette table, sinon elle ne survivra pas au prochain build.

### Réappliquer après un rebuild

```bash
python3 tools/apply-fixes.py
```

Idempotent : ne fait rien s'il n'y a rien à réparer. Les pages Astro sont détectées
automatiquement (celles qui chargent `/_astro/*.css`), donc ajouter une page au site ne
demande aucune modification de l'outillage.

> Deux bugs corrigés le 11/08/2026 : le script ne voyait que **6 pages sur 12** (il ne
> lisait que les 4 000 premiers caractères, trop court pour les `<head>` chargés de
> JSON-LD), et sa constante de version était en retard sur celle en ligne — il
> **rétrogradait** donc le `?v=` de `site-fixes.css` à chaque passage, faisant resservir
> une feuille en cache. `CSS_VERSION` et `JS_VERSION` sont désormais distinctes : les
> bumper ici en même temps que dans les pages.

### Le correctif définitif

`astro-patch/` contient le composant `MobileNav.astro` et les instructions pour porter
les deux correctifs **dans les sources Astro** — c'est ce qu'il faut faire dès qu'on
remet la main sur le projet source. Une fois fait, `python3 tools/apply-fixes.py --remove`
retire les béquilles et `EXPECT_FIXES = False` dans `tools/check-site.py` désactive le
contrôle correspondant.

---

### 3 bis. Section vidéo de l'accueil (`#presentation`)

Ajoutée le 05/10/2026 juste sous le hero, avant « Le constat » : un motion design de 90 s
(lecture muette en boucle au défilement, bouton « Activer le son »). Comme `#preuve`, c'est du
contenu posé par-dessus le build Astro, inséré entre les marqueurs `VIDEO-PRESENTATION` par :

```bash
python3 tools/build-video-presentation.py           # (ré)insère la section
python3 tools/build-video-presentation.py --check   # signale son absence
```

`apply-fixes.py` l'appelle et le contrôle. Fichiers : `assets/gold-strategies-presentation.mp4`
et `.jpg`. Styles et script sont dans le bloc lui-même. Pour changer de vidéo : remplacer les
deux fichiers et incrémenter `VERSION` dans le script. Les sources du motion sont dans
`gold-strategies/motion-presentation-3d/` (version 3D du 11/10/2026 : objets en volume aux couleurs du logo, quatre phrases de voix modifiées ; rendue avec HyperFrames ;
l'ancienne version est dans `motion-presentation-site/`) ; les chiffres du plan « résultat »
datent du journal du 09/10/2026 (page Résultats, commit 86a33dd) et ne se mettent pas à jour seuls.

### 3 ter. Gold Strategies App : page, bloc d'accueil, menu et pied de page (09/11/2026)

L'application membre (https://app.gold-strategies.com, dépôt `application-gold-strategies`) a son
logo, décliné du logo VIP (sources : `~/claude/gold-strategies/identite-gold-strategies-app/`).
Sur le site :

- **Page `/application/`** (charte legacy, gabarit de `guides/`) : ce que contient l'app, les
  formules et leurs prix, l'ajout à l'écran d'accueil. Chaque phrase reprend `src/config/plans.js`
  et `src/config/schedule.js` de l'app : **la relire dès qu'une offre ou un prix change.** L'« Agent
  IA » de l'app n'y figure pas (démonstration, aucun modèle branché au 09/11/2026).
- **Bloc `#application` de l'accueil**, juste après `#preuve`, entre les marqueurs
  `APP-PRESENTATION`, inséré par `python3 tools/build-app-presentation.py` (`--check` signale son
  absence) ; `apply-fixes.py` l'appelle et le contrôle. Image : `img/gold-strategies-app-640.webp`.
- **Menu** : bouton-icône « L'app » (vers `/application/`) et lien « Espace membre » (connexion
  directe à l'app) dans `.nav-cta`, sur les 128 pages. Sur la barre de bureau, seul le bouton-icône
  s'affiche (pages Astro ≥ 1180 px, pages legacy ≥ 1280 px) : la barre n'a pas la place d'un bouton
  texte (mesuré : 9 px libres à 1180 px sur les pages legacy ; sur les pages Astro, un bouton texte
  passait les deux boutons existants sur deux lignes). Les deux menus mobiles reprennent les deux
  liens avec leur texte. Styles : `site-fixes.css` § 12 (Astro) et fin de `style.css` (legacy,
  `?v=20261109`).
- **Pied de page**, colonne « Gold Strategies », après « Communauté Telegram » : « Application »
  et « Espace membre ».

Pages Astro : `apply-fixes.py` (`fix_nav_app`, `fix_footer_app`) remet bouton et liens après un
rebuild. Pages legacy : posés une fois dans leur HTML ; une nouvelle page legacy copiée d'une page
existante les hérite.

### 3 quater. FAQ et schéma FAQPage (15/12/2026)

Décision d'Olivier du 15/12/2026 : des FAQ sur les pages, rédigées pour être reprises par les
moteurs IA, **avec** leur schéma `FAQPage` — la convention « pas de FAQPage » est levée (hors
articles du blog, voir § 4). Règles de rédaction : réponse autoportante dès la première phrase,
première personne, aucune promesse de gain ni conseil personnalisé, uniquement des faits publiés
ailleurs sur le site (prix, horaires, offres : à relire quand ils changent).

`tools/build-faq.py` (appelé et contrôlé par `apply-fixes.py`) :

- **génère le schéma `FAQPage` depuis la FAQ visible** (`<details>` + `<summary>`, balisage
  Astro ou legacy) de toutes les pages indexables hors blog, entre les marqueurs `FAQ-SCHEMA`,
  avant le premier JSON-LD de l'en-tête. Ajouter ou modifier une question visible, puis relancer
  le script : le schéma suit. Ne jamais éditer le bloc à la main ;
- laisse en place un `FAQPage` déjà posé hors marqueurs (pages Astro dont le build l'inclut,
  `/xauusd/`) et **signale** s'il ne correspond plus à la FAQ visible ;
- pose les FAQ des pages Astro qui n'en avaient pas (`a-propos`, `analyses`, table
  `BLOCS_ASTRO`) entre les marqueurs `FAQ-BLOC`, avant la section d'appel final. Les FAQ des
  pages legacy (`application`, `guides`…) sont écrites directement dans leur HTML.

```bash
python3 tools/build-faq.py           # pose / met à jour
python3 tools/build-faq.py --check   # code 1 s'il reste quelque chose à faire
```

### 4. Section « preuve hebdomadaire » de l'accueil (`#preuve`)

Ajoutée le 18/08/2026 en **3ᵉ position** de la page d'accueil, juste après « Le constat ».
Elle montre le résultat de chaque semaine depuis l'ouverture du journal de trades — barres
hebdomadaires, courbe de cumul, semaine perdante comprise — et renvoie vers `/resultats/`.

C'est du **contenu ajouté par-dessus le build** : un rebuild Astro l'efface, comme le reste.
Elle n'est donc pas écrite à la main mais **générée depuis le journal réel** :

```bash
python3 tools/build-preuve-hebdo.py           # (re)génère la section dans index.html
python3 tools/build-preuve-hebdo.py --check   # signale son absence ou sa péremption
```

Source : `~/claude/gold-strategies/trading/journal trades/journal_master.csv` et, à côté,
`contexte_compte.json` (devise du compte — USD —, capital de départ, total versé : la note de la
section en est tirée, comme la page Résultats ; corrigé le 11/10/2026, l'ancienne version écrivait
« € » et « 300 € » en dur). Le HTML est délimité par les marqueurs
`<!-- PREUVE-HEBDO:START -->` / `<!-- PREUVE-HEBDO:END -->` — **ne rien éditer entre les
deux**, la prochaine exécution écraserait la retouche. Pour changer le texte, la mise en
page ou le graphique, modifier `tools/build-preuve-hebdo.py`.

`apply-fixes.py` appelle ce script automatiquement, et `--check` le contrôle : après un
rebuild, `python3 tools/apply-fixes.py` remet la section en place avec les chiffres à jour.

Le style vit dans `assets/site-fixes.css` (§ 11) et l'animation du tracé dans
`assets/site-fixes.js` — volontairement indépendante de GSAP, dont le script est régénéré
à chaque build.

**À réexécuter après chaque mise à jour du journal** (la routine `journal-trades` du
vendredi soir), sinon la section vieillit sur place.

## 3. Cache-busting

`assets/style.css` est appelé avec `?v=AAAAMMJJ` dans les pages legacy.
**Toute modification de `style.css` impose de bumper cette version partout**, sinon les
visiteurs gardent l'ancienne feuille en cache :

```bash
cd "refonte" && grep -rl "style.css?v=20260725" --include="*.html" . | xargs sed -i '' 's|style\.css?v=20260725|style.css?v=NOUVELLE_DATE|g'
```

Même logique pour `site-fixes.css` / `nav-mobile.js` (paramètre `?v=` dans les 10 pages Astro).

### En-têtes de cache

Depuis le 25/07/2026, `.htaccess` fixe explicitement les en-têtes (avant, le HTML n'en
avait aucun et les navigateurs gardaient une page publiée plusieurs heures — une
publication pouvait rester invisible malgré un déploiement réussi) :

| Type | `Cache-Control` |
|---|---|
| `.html` | `no-cache, must-revalidate` (revalidé à chaque visite, l'ETag évite le retéléchargement) |
| `.css` `.js` | `public, max-age=604800` — d'où l'importance du `?v=` |
| images, polices | `public, max-age=31536000` (noms uniques par article) |
| `.xml` `.txt` | `public, max-age=3600` |

Vérification : `curl -sI https://gold-strategies.com/blog/ | grep -i cache-control`.

---

## 4. Publier un article hebdo — les 5 points d'intégration

Le skill `~/.claude/skills/analyse-hebdo-gold-strategies/` automatise tout ça. En manuel,
ne pas oublier un seul de ces points :

1. `blog/[slug]/index.html` — l'article, charte legacy (gabarit de référence :
   `blog/analyse-hebdo-petrole-100-taux-4-pourcent-25-juillet-2026/`)
2. `blog/index.html` — carte en **première position** de `.blog-grid` **et** compteur
   « N analyses & réflexions » incrémenté
3. `index.html` — tuile en première position de la galerie `#galTrack` (garder 6 tuiles :
   retirer la plus ancienne)
4. `sitemap.xml` — URL de l'article, priorité 0.5
5. `img/blog/[slug-tronqué]-1.jpg` — bannière convertie :
   `sips -s format jpeg -s formatOptions 82 --resampleWidth 1600 [source] --out img/blog/[nom].jpg`
   (viser < 300 Ko, **ratio 40/21** pour ne pas être rognée)

La bannière contient le titre → le `h1` de l'article doit être `class="sr-only"`.
Schéma `FAQPage` : autorisé depuis le 15/12/2026 (convention « pas de FAQPage » levée par
Olivier, voir § 3 quater). Le gabarit de l'article hebdo ne le pose pas encore : les articles
gardent leur commentaire « PAS de schéma FAQPage » tant que le skill n'est pas mis à jour.

---

## 5. Outillage

| Commande | Rôle |
|---|---|
| `python3 tools/check-site.py` | contrôles avant déploiement (voir ci-dessous) |
| `python3 tools/apply-fixes.py` | réinjecte les correctifs dans les pages Astro (menu déroulant, section `#preuve`, retouches de texte) |
| `python3 tools/build-preuve-hebdo.py` | régénère la section « preuve hebdomadaire » de l'accueil depuis le journal |
| `python3 tools/build-faq.py` | FAQ des pages et schéma `FAQPage` tiré de la FAQ visible (`--check` pour contrôler) |
| `python3 tools/offre-noel.py [--retirer\|--check]` | offre de Noël 2026 (690 € jusqu'au 31/12) : section accueil + /formation/, og:image, prix de /formation/ ; à retirer le 01/01/2027 puis `build-faq.py` |
| `python3 tools/apply-fixes.py --check` | vérifie sans rien modifier |
| `python3 tools/apply-fixes.py --remove` | retire les correctifs (après portage dans Astro) |
| `sh tools/install-hooks.sh` | (ré)installe le garde-fou `pre-push` |

`check-site.py` vérifie : correctifs présents sur les pages Astro, une seule version de
cache-busting, `sitemap.xml` ↔ dossiers `blog/`, compteur du blog = nombre de cartes,
images référencées présentes, ratio des bannières mises en avant (avertissement).

### Garde-fou pre-push

Un hook `pre-push` lance `check-site.py` et **refuse le push** si le site partirait
cassé — puisqu'un push est un déploiement immédiat. Il est déjà installé sur ce Mac ;
après un nouveau clone, le remettre avec `sh tools/install-hooks.sh`.
En cas d'urgence : `git push --no-verify`.

---

## 6. Vérifications visuelles avant push

```bash
cd "refonte" && python3 -m http.server 8642
```

- Desktop **et** mobile 375 px sur : l'accueil, `/blog/`, le nouvel article
- Mobile : le burger ouvre bien le menu sur les pages Astro **et** sur les pages legacy
- Article en mobile : le tableau défile dans son `.tableau-wrapper` sans faire déborder la page
- Console sans erreur

## 7. Bulle WhatsApp, consentement et mesure d'audience

Ajouté le 12/10/2026. Tout le code est dans `assets/contact-mesure.js` : bulle WhatsApp en bas
à droite, bandeau de consentement, chargement de Google Analytics 4 et événements de contact.

- **Chargement** : le fichier n'est référencé dans aucune page. Il est chargé par les dernières
  lignes de `assets/main.js` (pages legacy) et de `assets/site-fixes.js` (pages Astro). Une
  page créée à partir d'un gabarit existant l'obtient donc sans rien faire.
- **Règle** : Google Analytics n'est chargé, et aucun cookie de mesure n'est déposé, qu'après
  un « Accepter ». Ne pas ajouter de balise Google dans le HTML des pages : elle partirait
  avant le consentement.
- **Réglages** : le bloc `CFG` en tête du fichier (identifiant de mesure `G-KGTFK0K5D4`,
  numéro WhatsApp, phrase pré-remplie, couleurs).
- **Événements envoyés** : `contact_whatsapp`, `clic_telegram`, `contact_email`,
  `contact_telephone`, `prise_rdv`, `contact_formulaire`. Les clics sortants, le défilement
  et les pages vues viennent des mesures améliorées de la propriété.
- **Propriété Analytics** : « Gold Strategies - gold-strategies.com », compte « fiducia ia ».
- **Après modification du fichier** : changer le `?v=` dans les deux lignes de chargement
  (`main.js` et `site-fixes.js`), puis bumper `main.js` et `site-fixes.js` dans les pages
  comme au § 3, et `SITEJS_VERSION` dans `tools/apply-fixes.py`.
- **Information du visiteur** : section `#cookies` de `mentions-legales/index.html`, vers
  laquelle pointe le bandeau. À tenir à jour si la mesure change.
