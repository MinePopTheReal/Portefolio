# Journal de développement

## 2026-11-29 — Structure de base du site

**Fichiers créés :**
- `index.html` — Structure HTML sémantique (hero, nav, sections parcours/projets/contact, footer)
- `css/style.css` — Reset CSS + variables CSS (design system complet) + composants de base
- `js/main.js` — Point d'entrée JS (vide pour l'instant)
- `data/parcours.json` — Données formation/expériences (4 entrées exemples)
- `data/projets.json` — Données projets (3 entrées exemples)

**Décisions :**
- **Variables CSS centralisées** : toutes les couleurs, tailles, espacements, z-index dans `:root` → changer le thème = modifier un seul bloc
- **Typo monospace** (IBM Plex Mono) pour l'ambiance ASCII, fallback système
- **Grilles responsives** via `auto-fit` + `minmax()` → pas de media queries complexes pour les cartes
- **Données externes (JSON)** : parcours et projets injectés via JS plus tard → ajouter un projet = éditer un fichier JSON, pas du HTML
- **Canvas hero** préparé (`<canvas id="hero-canvas">`) pour l'effet "zoom lumineux" à venir
- **Nav fixed** en haut à droite (bas à droite sur mobile)

**Prochaine étape :** Charger les JSON et injecter le HTML dans les grilles (parcours + projets)

---

## 2026-11-29 — Chargement données + injection HTML

**Fichiers modifiés :**
- `js/main.js` — Logique complète : `fetch()` parallèle des 2 JSON, templates strings pour générer le HTML, injection dans les grilles
- `css/style.css` — Styles pour les nouvelles classes `.parcours-card__*` et `.projet-card__*`

**Ce qui fonctionne maintenant :**
- Au chargement de la page (via serveur local), les 4 entrées parcours et 3 projets s'affichent
- Cartes "Parcours" : icône, titre, lieu/période, description
- Cartes "Projets" : image (placeholder 📷 si pas de fichier), titre, description, tags, liens Code/Démo
- Gestion d'erreur silencieuse (console.log + grille vide si JSON inaccessible)

**Décisions :**
- **Templates strings** (pas de template engine) : simple, lisible, zéro dépendance
- **`Promise.all`** pour charger les 2 JSON en parallèle → plus rapide
- **`loading="lazy"`** sur les images projets → performance
- **`rel="noopener"`** sur liens externes → sécurité
- **Classes BEM-like** (`.parcours-card__titre`, `.projet-card__media`) : prévisibles, évitent les conflits

**Prochaine étape :** Effet "zoom lumineux" sur le canvas hero (ASCII art qui grossit/s'illumine au survol souris)

---

## 2026-11-29 — Effet "Zoom lumineux" ASCII (Hero)

**Fichiers modifiés :**
- `css/style.css` — Variables CSS pour paramétrer l'effet (`--ascii-char-size`, `--ascii-cols`, `--ascii-glow-radius`, `--ascii-glow-scale`, `--ascii-char-set`, etc.)
- `js/main.js` — Classe `AsciiGlowEffect` complète (≈150 lignes) : grille ASCII responsive, suivi souris, grossissement + coloration jaune locale, animation "respiration" subtile

**Comportement :**
- Fond hero : grille de caractères ASCII (palette `█▓▒░@%#*+=-:. `) quasi invisibles (opacité 0.15)
- Au survol souris : dans un rayon de ~180px, les caractères **grossissent** (×2.5 max), **s'éclaircissent** (opacité → 1), **deviennent jaune** (#ffd700) et **changent vers des caractères plus denses** (plus "pleins")
- Animation continue légère ("respiration") via `sin/cos` sur chaque caractère
- Responsive : recalcul grille au resize (debounced 150ms)
- Zéro dépendance, ~60fps natif via `requestAnimationFrame`

**Décisions :**
- **Variables CSS** pour tout paramétrer sans toucher au JS : change `--ascii-glow-radius: 300` pour agrandir la loupe, `--ascii-char-set` pour changer le style visuel
- **Biais probabiliste** à la génération (`Math.random() ** 2`) : plus de caractères clairs (`.`, `:`) au repos → fond discret, lisible
- **Interpolation couleur** : blanc cassé (#f5f5f5) → jaune (#ffd700) selon distance souris
- **Changement de caractère** sous la loupe : index décalé vers le début du charset (caractères plus "pleins") → effet de "révélation"
- **`ctx.scale()`** pour le grossissement : simple, performant, qualité native

**Pour bidouiller :**
| Paramètre | Variable CSS (dans `:root`) | Effet |
|-----------|----------------------------|-------|
| Taille caractères | `--ascii-char-size: 14px` | Plus grand = plus lisible, moins dense |
| Rayon loupe | `--ascii-glow-radius: 180` | Zone d'influence de la souris |
| Grossissement max | `--ascii-glow-scale: 2.5` | Facteur de zoom sous la souris |
| Palette ASCII | `--ascii-char-set: "█▓▒░@%#*+=-:. "` | Style visuel (essaye `"@%#*+=-:. "`) |
| Opacité repos | `--ascii-base-opacity: 0.15` | Visibilité du fond sans souris |
| Vitesse animation | `--ascii-anim-speed: 0.02` | Rapidité de la "respiration" |

**Prochaine étape :** Peaufiner le hero (titre en ASCII ?), ou passer à la section Projets (images réelles, hover plus riche), ou Contact/Footer.

---

## 2026-11-29 — Optimisation fluidité + Scroll fade (Étape 3.1)

**Fichiers modifiés :**
- `css/style.css` — `--ascii-char-size: 18px` (grille moins dense), nouvelles variables `--ascii-fade-start` / `--ascii-fade-end`, gradient `.hero::after` pour transition visuelle
- `js/main.js` — Réécriture complète `AsciiGlowEffect` :
  - **Render optimisé** : suppression de `save/translate/scale/restore` par caractère → dessin direct avec `fontSize` calculé (~10x plus fluide)
  - **Scroll fade** : listener `scroll` throttlé via `requestAnimationFrame`, calcule `scrollProgress` (0→1), module `globalOpacity` entre `fadeStart` (0.6) et `fadeEnd` (1.0)
  - **Variables CSS** : tous les paramètres pilotables sans toucher au JS

**Résultat :**
- Souris : effet loupe **beaucoup plus fluide/réactif** (60fps stable)
- Scroll : l'ASCII **s'estompe progressivement** à partir de 60% du hero, invisible à 100%
- Visuel : gradient au bas du hero pour transition douce vers la section Parcours
- Grille : moins dense (18px vs 14px) → plus lisible, plus léger

**Pour bidouiller (dans `css/style.css` → `:root`) :**
| Variable | Défaut | Effet |
|----------|--------|-------|
| `--ascii-char-size` | `18px` | `14px` = plus dense, `24px` = plus aéré |
| `--ascii-fade-start` | `0.6` | % scroll où le fade commence (0.4 = plus tôt) |
| `--ascii-fade-end` | `1.0` | % scroll où l'ASCII est invisible (0.8 = plus tôt) |
| `--ascii-base-opacity` | `0.12` | Visibilité au repos (0.05 = quasi invisible) |

**Prochaine étape :** Three.js setup + scène 3D scroll-linked (Étape 3.2)

---

## 2026-11-29 — Traînée lumineuse souris (Mouse Trail)

**Fichiers modifiés :**
- `css/style.css` — 5 nouvelles variables CSS pour la traînée (`--ascii-trail-length`, `--ascii-trail-radius`, `--ascii-trail-opacity`, `--ascii-trail-fade`, `--ascii-trail-scale`)
- `js/main.js` — `AsciiGlowEffect` enrichi :
  - `mouseTrail[]` : historique des positions souris avec `life` (0→1)
  - `mousemove` : push point + limite longueur (`trailLength`)
  - `animate()` : decay exponentiel `life *= trailFade` par frame, nettoyage < 0.01
  - `render()` : calcule `trailInfluence` pour chaque caractère (distance + life), combine avec `influence` souris (max), applique scale/opacité/couleur/caractère

**Résultat :**
- En bougeant la souris, une **traînée lumineuse jaune** suit le curseur
- La traînée **s'estompe naturellement** (fondu exponentiel ~8% par frame)
- Effet **subtil, fluide, élégant** — pas d'accumulation, pas de saccades
- La loupe (souris actuelle) reste prioritaire si plus forte

**Pour bidouiller (dans `css/style.css` → `:root`) :**
| Variable | Défaut | Effet |
|----------|--------|-------|
| `--ascii-trail-length` | `20` | Nb points mémorisés (plus = traînée plus longue) |
| `--ascii-trail-radius` | `120` | Rayon d'influence de la traînée (px) |
| `--ascii-trail-opacity` | `0.35` | Intensité max de la traînée |
| `--ascii-trail-fade` | `0.92` | Vitesse de fondu (0.9 = rapide, 0.98 = lent) |
| `--ascii-trail-scale` | `1.8` | Grossissement max sur la traînée |

**Prochaine étape :** Three.js setup + scène 3D scroll-linked (Étape 3.2)
---

## 2026-11-29 — Mise en place de CLAUDE.md

**Fichiers créés / modifiés :**
- `CLAUDE.md` — Créé : traduction anglaise de `.clinerules` + nouvelles règles (code et commentaires en anglais, Claude ne commit jamais, Claude doit contredire si une idée n'est pas réaliste) + feuille de route
- `.gitignore` — Vidé : `.clinerules` est maintenant suivi par git
- `JOURNAL.md`, `index.html` — Années corrigées (2025 → 2026)

**Décisions :**
- `CLAUDE.md` devient la référence (c'est le fichier que Claude Code lit automatiquement)
- Langues : code/commentaires/noms en anglais, explications et journal en français
- Feuille de route (pas encore commencée) : forme 3D en ASCII qui suit le scroll, refonte Projets/Parcours façon awwwards, page admin pour ajouter des projets

**À décider :** supprimer `.clinerules` (doublon de `CLAUDE.md`) ?

---

## 2026-11-29 — Nettoyage, passage en anglais, découpage en modules

**Fichiers supprimés :** `css/style.css`, `data/parcours.json`, `data/projets.json`, et l'effet ASCII 2D du hero (classe `AsciiGlowEffect`) — il sera remplacé par la scène Three.js.

**Fichiers créés :**
- `css/base.css` (variables, reset, utilitaires, composants communs), `css/layout.css` (nav, sections, contact, footer), `css/sections/hero.css`, `career.css`, `projects.css`
- `js/data.js` (`loadData`), `js/sections/career.js` (`renderCareer`), `js/sections/projects.js` (`renderProjects`)
- `data/career.json`, `data/projects.json` (clés en anglais)
- Dossiers vides `js/hero/`, `assets/images/`, `assets/icons/` (avec un `.gitkeep` pour que git les garde)

**Fichiers modifiés :** `index.html` (5 feuilles CSS, `<script type="module">`, ids/classes en anglais), `js/main.js` (réduit à un point d'entrée), `CLAUDE.md` (structure + feuille de route)

**Décisions :**
- Code, commentaires et noms en anglais ; contenu du site en français
- Modules ES : un fichier par rôle (requis aussi par Three.js)
- JSON : `etablissement`/`entreprise` fusionnés en `organization`, emojis retirés, `lienDemo` retiré (projets non web), `image: null` tant qu'il n'y a pas de capture
- Three.js validé pour la future scène 3D ; page admin repoussée (on reste sur le JSON)

**Prochaine étape :** définir précisément la scène 3D ASCII (forme, lumière, comportement au scroll)

---

## 2026-11-29 — Scène 3D, étape 1 : Three.js + sphère

**Fichiers créés :**
- `vendor/three/` — copie locale de Three.js 0.187.0 (`three.module.js` + `three.core.js` + licence)
- `js/hero/scene.js` — scène 3D : caméra, sphère, 2 lumières, boucle de rendu ; réglages dans l'objet `CONFIG` en haut du fichier

**Fichiers modifiés :**
- `index.html` — import map (`"three"` → `vendor/three/three.module.js`) + `<canvas id="scene-canvas">`
- `css/layout.css` — `.scene-canvas` : calque fixe plein écran derrière la page
- `js/main.js` — lance la scène (dans un try/catch : sans WebGL, le reste du site marche)
- `CLAUDE.md` — arborescence

**Décisions :**
- Three.js en copie locale (pas de CDN) : pas de dépendance à un service externe, version figée
- Canvas `position: fixed` sur toute la page (et pas seulement dans le hero) : la sphère devra suivre le scroll jusqu'au Parcours
- Réglages 3D dans un objet JS `CONFIG` plutôt qu'en variables CSS : Three.js lit des valeurs JS

**Spécification validée pour la suite :** sphère à courbes de niveau ; souris (ordi uniquement) = lumière + légère rotation + effet loupe ; fond ASCII seulement sur le hero avec fondu vers le bas ; au scroll, la sphère pivote, glisse à droite (à moitié visible sur le Parcours) puis s'estompe avant les Projets ; sections en plein écran ; mobile : lumière fixe, scroll conservé.

**Prochaine étape :** shader de conversion en ASCII

---

## 2026-11-29 — Scène 3D, étape 2 : rendu ASCII

**Fichiers créés :**
- `js/hero/ascii-pass.js` — convertit chaque image de la scène 3D en caractères : rendu dans une image cachée basse résolution (1 pixel = 1 cellule), « planche » de caractères dessinée au démarrage, shader qui choisit le caractère selon la luminosité

**Fichiers modifiés :**
- `js/hero/scene.js` — réglages ASCII dans `CONFIG` (`asciiCharset`, `asciiCellSize`, `asciiColor`), rendu via `asciiPass.render()` au lieu du rendu direct
- `CLAUDE.md` — arborescence

**Décisions :**
- Palette ASCII classique `" .:-=+*#%@"`, cellules de 12px
- Caractères gris-blanc ; plus c'est éclairé, plus le caractère est dense ET opaque ; le jaune est réservé à la lumière de la souris (étape 3)
- Planche de caractères dessinée avec la police de la page → si on change de police, l'ASCII suit
- Correction : `textureGrad` dans le shader pour supprimer de fines lignes grises aux bords des cellules

**Prochaine étape :** courbes de niveau sur la sphère

---

## 2026-11-29 — Netteté de l'ASCII + courbes de niveau

**Fichiers créés :**
- `js/hero/contour-texture.js` — dessine 5 lignes ondulées sur une image 2048×1024 enroulée autour de la sphère (comme une carte sur un globe)

**Fichiers modifiés :**
- `js/hero/ascii-pass.js` — rendu « pixel-perfect » : la planche de caractères est dessinée à la taille exacte des cellules en pixels physiques, et le shader recopie les pixels un à un (`texelFetch`) au lieu de rétrécir des caractères dessinés en grand (→ flou)
- `js/hero/scene.js` — plus de plafond de résolution (`maxPixelRatio` supprimé), texture des courbes sur la sphère, réglages `contour*` dans `CONFIG`, format de la caméra calé sur la grille de caractères (sphère parfaitement ronde)

**Décisions :**
- Courbes : 5 lignes, ondulées (2 sinusoïdes superposées), statiques, claires sur une sphère plus sombre
- Taille de cellule passée à 20px (réglage fait par toi)

**Prochaine étape :** lumière qui suit la souris + légère rotation + effet loupe (étape 3)

---

## 2026-11-29 — De l'ASCII au tramage (dithering)

**Fichiers supprimés :** `js/hero/ascii-pass.js`

**Fichiers créés :**
- `js/hero/dither-pass.js` — tramage ordonné de Bayer : pour chaque carré, la luminosité de la scène est comparée à un seuil tiré d'une matrice 4×4 répétée sur l'écran ; au-dessus → carré gris (de la luminosité de la scène), en dessous → carré vide

**Fichiers modifiés :**
- `js/hero/scene.js` — utilise `createDitherPass`, réglages `ditherCellSize` / `ditherColor` dans `CONFIG`
- `CLAUDE.md` — direction artistique (tramage au lieu d'ASCII, style cartographique), feuille de route, arborescence

**Décisions :**
- L'image de référence (`reference.png`) montre du tramage, pas des caractères → on remplace l'ASCII
- Carrés de 4px, gris dégradés (pas 1-bit pur), matrice de Bayer 4×4
- Plus besoin de planche de caractères : le code est plus simple
- L'effet « loupe » sera à redéfinir pour des carrés (étape souris)

**Prochaine étape :** souris : lumière + légère rotation + effet loupe

---

## 2026-11-29 — Tramage limité aux ombres (`ditherRange`)

**Problème :** dans les zones sombres, des lignes et colonnes entières de carrés manquaient. C'est le fonctionnement normal du tramage de Bayer (il remplace les gris par des trous), mais pas l'effet voulu : on veut des carrés présents, juste plus sombres.

**Fichiers modifiés :**
- `js/hero/dither-pass.js` — nouveau paramètre `uDitherRange` : les seuils de Bayer sont ramenés entre 0 et cette valeur → au-dessus, tous les carrés sont allumés (seule la teinte varie) ; les trous n'apparaissent que dans les ombres
- `js/hero/scene.js` — réglage `ditherRange: 0.35` dans `CONFIG`

**Décision :** 0.35 par défaut (0 = aucun trou, 1 = tramage complet)

---

## 2026-11-29 — Grain du tramage (densité min/max)

**Problème :** avec `ditherRange`, les zones éclairées étaient lisses (plus de grain), alors que la référence a une trame en damier/quinconce partout.

**Fichiers modifiés :**
- `js/hero/dither-pass.js` — la luminosité ne décide plus directement des trous : elle choisit une *densité* (part de carrés allumés) entre `uMinDensity` (zones sombres) et `uMaxDensity` (zones claires) ; dans les ombres profondes la densité s'efface vers 0 (`uShadowFade`). `ditherRange` supprimé.
- `js/hero/scene.js` — réglages `ditherMinDensity: 0.5`, `ditherMaxDensity: 0.94`, `ditherShadowFade: 0.15`

**Pourquoi ces valeurs :** avec la matrice de Bayer 4×4, 15/16 = un trou isolé (grain léger), 12/16 = trous en grille, 8/16 = damier parfait, 4/16 et moins = lignes/colonnes vides (l'effet qui gênait au départ). La densité ne descend donc jamais sous le damier, sauf dans les ombres.

---

## 2026-11-30 — Grille de points du hero + bouclier autour du curseur

**Fichiers créés :**
- `js/hero/dot-grid.js` — grille de carrés de 4px tous les 24px (Canvas 2D). Chaque point a une *cible* : sa place, ou le bord du bouclier si sa place est dedans ; un ressort amorti l'y emmène (effet élastique léger). Réglages dans son propre `CONFIG`.

**Fichiers modifiés :**
- `index.html` — `<canvas id="hero-dots">` dans le hero
- `css/sections/hero.css` — `.hero-dots` : calque sous la scène 3D, fondu vers le bas via `mask-image` (`--dots-fade-start` / `--dots-fade-end`)
- `js/main.js` — lance la grille (indépendante de WebGL)
- `js/hero/dither-pass.js` — les carrés vides SUR la sphère sont peints de la couleur du fond (`uBackground`) pour masquer les points derrière ; couleurs passées « telles quelles » (`LinearSRGBColorSpace`)
- `js/hero/scene.js` — transmet `--bg` au shader
- `CLAUDE.md` — arborescence, direction artistique, feuille de route

**Décisions :**
- Idée « bouclier » (répulsion) à la place de l'effet loupe
- Retour élastique léger, mouvement libre (pas calé sur la grille), espacement 24px, la grille défile avec le hero, rien sur mobile
- Première version par *force* trop timide → remplacée par la version *cible* (disque vide net)
- Mouvement indépendant de la fréquence de l'écran (60/120/144 Hz) grâce à `step`
- Calcul en pause quand le hero n'est plus visible (`IntersectionObserver`)

**Prochaine étape :** lumière qui suit la souris (sphère) + points éclairés au bord du bouclier + légère rotation

---

## 2026-11-30 — Souris : lumière, inclinaison de la sphère, anneau jaune

**Fichiers créés :**
- `js/hero/pointer.js` — position de la souris partagée entre la grille et la scène 3D (souris uniquement, ignore le tactile)

**Fichiers modifiés :**
- `js/hero/scene.js` — la sphère est dans un `Group` (le groupe s'incline vers la souris ; la sphère tournera au scroll) ; la lumière vient de la direction du curseur *par rapport au centre de la sphère* ; suivi fluide indépendant de la fréquence d'écran ; retour au repos quand la souris quitte la fenêtre. Réglages `mouseLightRange`, `mouseTiltMax` (12°), `mouseSmoothing`.
- `js/hero/dot-grid.js` — utilise `pointer.js` ; les points au bord du bouclier passent progressivement au jaune (`--accent`) sur `glowWidth` px
- `CLAUDE.md` — arborescence, feuille de route

**Décisions :**
- Jaune uniquement sur l'anneau de points du bouclier (la sphère reste en gris)
- Scroll (étape suivante) : demi-tour autour de l'axe vertical, glisse à droite à moitié visible, même taille, puis se dissout dans la trame avant les Projets ; sur mobile la sphère rétrécit en glissant

---

## 2026-11-30 — Traînée lumineuse + chorégraphie au scroll

**Fichiers créés :**
- `js/hero/scroll-progress.js` — transforme la position de scroll en deux progressions de 0 à 1 : `travel` (la sphère glisse à droite) et `dissolve` (elle se dissout). Réglages de timing dans son `CONFIG`.

**Fichiers modifiés :**
- `js/hero/dot-grid.js` — chaque point garde sa lueur jaune un instant (`trailFade`) → traînée derrière le curseur
- `js/hero/scene.js` — `updateScrollEffects()` : glisse à droite (centre sur le bord droit = moitié visible), demi-tour sur l'axe vertical, taille adaptée aux écrans étroits (`maxScreenShare`) et réduite sur mobile (`narrowEndScale`) ; canvas vidé une fois et calculs 3D en pause quand la sphère est entièrement dissoute
- `js/hero/dither-pass.js` — `uDissolve` / `setDissolve()` : baisse la densité de la trame → les carrés disparaissent un à un dans l'ordre de Bayer
- `css/layout.css` — sections `min-height: 100vh` ; fonds de Parcours et Projets transparents (sinon ils cachent la sphère, le calque 3D étant derrière le contenu)
- `CLAUDE.md` — arborescence, feuille de route

**Décisions :**
- Timing : arrivée à droite quand le haut du Parcours est à 30 % de l'écran, pause pendant la lecture, dissolution quand le haut des Projets passe de 90 % à 40 %
- Première version : la dissolution commençait juste après l'arrivée (Parcours ~1 écran de haut) → ajout d'une pause
- Le fond alterné de la section Projets est retiré pour l'instant (la refonte redéfinira le style des sections)
- Tests : captures réelles à différentes positions de scroll via le protocole DevTools de Chromium

**À prévoir :** la refonte du Parcours doit laisser la droite de l'écran libre (la sphère y est à moitié visible, actuellement derrière les cartes)

---

## 2026-11-30 — Mouvement au scroll adouci (retard + inertie)

**Fichiers modifiés :**
- `js/hero/scene.js` — la sphère ne copie plus directement la progression du scroll : deux valeurs lissées (`travel`, `dissolve`) la suivent avec un ressort amorti (`springTowards`). Au premier affichage elles partent directement à la bonne valeur (pas d'animation si la page est rechargée au milieu). Réglages `scrollStiffness: 0.014`, `scrollDamping: 0.84`.

**Décisions :**
- Réglage choisi par simulation numérique de la réponse du ressort : ~0,4 s pour atteindre 90 % de la cible, dépassement ~2 % (« tout petit peu d'inertie ») ; les premières valeurs (0.05 / 0.78) étaient trop vives (0,2 s) avec 10 % de dépassement
- La sphère passe derrière les cartes opaques du Parcours : volontairement laissé tel quel jusqu'à la refonte

---

## 2026-11-30 — Refonte du Parcours : itinéraire cartographique épinglé

**Fichiers créés :**
- `js/effects/scramble.js` — `scrambleText(element, texte)` : effet « décodage » (caractères aléatoires qui se fixent de gauche à droite), réutilisable ; désactivé si le visiteur a demandé de réduire les animations

**Fichiers modifiés :**
- `index.html` — nouvelle structure du Parcours : fenêtre épinglée, barre du haut (titre, compteur, coordonnées), itinéraire (ligne + liste)
- `js/sections/career.js` — réécrit (`initCareer`) : génère les étapes ; la hauteur de la section dépend du nombre d'étapes ; au scroll, la ligne se remplit, les étapes atteintes apparaissent avec brouillage, compteur et coordonnées se mettent à jour ; clic = ouvrir/fermer la description (`aria-expanded`) ; liste qui glisse vers le haut si elle dépasse
- `css/sections/career.css` — réécrit : `position: sticky`, barre, ligne pointillée + remplissage jaune, losanges, descriptions animées (astuce `grid-template-rows: 0fr → 1fr`), survol seulement sur appareils avec souris (`@media (hover: hover)`), mobile pleine largeur
- `data/career.json` — ordre chronologique (plus ancien d'abord) + champ `coordinates`
- `js/main.js` — `initCareer` au lieu de `renderCareer`
- `CLAUDE.md` — arborescence, format des données, feuille de route

**Décisions :**
- Concept « itinéraire » + idée « fenêtre épinglée » (scrollytelling) ; barre du haut = n° de section + compteur + coordonnées GPS de l'étape en cours
- Descriptions au survol/clic, apparition par brouillage, ordre = ordre du fichier, même principe sur mobile
- Correction : en ouvrant une description, la liste remontait par-dessus la barre → itinéraire coupé en haut avec un fondu (`overflow: hidden` + `mask-image`)

## 2026-11-30 — Correctif : sphère transparente après un aller-retour au scroll

- **Bug** : après avoir fait disparaître la sphère (scroll jusqu'aux Projets) puis être remonté en haut, on voyait l'anneau jaune du bouclier *à travers* la sphère.
- **Cause** : le ressort qui lisse `dissolve` s'approche de 0 sans jamais l'atteindre exactement (ex. 0,0000008). Le shader testait `dissolve == 0` pour peindre les carrés vides de la sphère avec la couleur du fond ; avec une valeur « presque 0 », ces carrés restaient transparents.
- **Correctif** :
  - `js/hero/scene.js` : `springTowards` « colle » la valeur sur sa cible quand elle en est très proche et presque immobile.
  - `js/hero/dither-pass.js` : le shader tolère une petite marge (`dissolve < 0.001` = pas de dissolution), par sécurité.

## 2026-11-30 — Refonte des Projets, étape 1 : carrousel épinglé

- **Concept** (défini ensemble) : carrousel de projets carrés ; 3 visibles (1 sur mobile), le projet courant au centre, les voisins atténués. Plus tard : images tramées (étape 2) et « brouillard » tramé qui dérive sur les côtés (étape 3).
- **Navigation** : section épinglée comme le Parcours (pas d'interception de la molette = pas de scrolljacking) ; le scroll fait avancer d'un projet à la fois, avec un petit ressort (0,35 s, 1 % de rebond).
- **Survol** : « viseur cartographique » — 4 coins jaunes se resserrent, le titre se décode, « GitHub ↗ » apparaît. Aussi au clavier (Tab).
- **Clic** : ouvre `githubUrl` dans un nouvel onglet ; un projet sans lien n'est pas cliquable. Format du JSON inchangé.
- **Repères** : barre du haut `03 · PROJETS ── 02/03 ── 2023` et échelle graduée sous le carrousel (un trait par projet, remplissage jaune).
- **Refactor** : la barre du haut est devenue un composant commun `.section-bar` (`css/base.css`), utilisé par le Parcours et les Projets.
- Fichiers : `index.html`, `css/base.css`, `css/sections/career.css`, `css/sections/projects.css` (réécrit), `js/sections/projects.js` (réécrit, `renderProjects` → `initProjects`), `js/main.js`, `CLAUDE.md`.
- **Ajustement** : les titres des projets non courants restent brouillés (illisibles) ; le titre se décode quand le projet arrive au centre, et se rebrouille quand il en part. Plus d'animation au survol sur le titre. Nouvelle fonction `garbleText()` dans `js/effects/scramble.js` ; `aria-label` sur le titre pour que les lecteurs d'écran lisent toujours le vrai texte.

## 2026-11-30 — Refonte des Projets, étape 2 : images tramées

- Défilement raccourci : `scrollPerProject` 0,7 → 0,4 écran entre deux projets.
- **Images tramées** : chaque carré est un `<canvas>`. Une image de `projects.json` est convertie à la volée en petits carrés (trame de Bayer 4×4, même rendu que la sphère), avec recadrage carré centré et contraste automatique.
- **Sans image** (`image: null`, ou image introuvable) : une carte topographique est générée (quelques « collines », courbes de niveau à épaisseur constante). Sa forme dépend de l'`id` du projet → chaque projet a sa carte, toujours la même.
- Fichiers : `js/effects/dither.js` (nouveau, tramage réutilisable sur canvas 2D), `js/sections/project-visual.js` (nouveau), `js/sections/projects.js`, `css/sections/projects.css`, `CLAUDE.md`.
- Décision : tramage en Canvas 2D plutôt qu'avec Three.js/WebGL (images petites et statiques : plus simple, aucun risque de dépasser la limite de contextes WebGL).

## 2026-11-30 — Refonte des Projets, étape 3 : brouillard tramé

- Un `<canvas>` posé sur le carrousel peint, sur chaque côté de l'écran, des petits carrés qui cachent les projets : de plus en plus denses vers le bord (complètement couvert tout au bord).
- Un « bruit » doux (comme des nuages) rend le contour irrégulier (côtés, haut et bas) et place les carrés gris ; il glisse lentement → le brouillard dérive.
- Rendu 1-bit : chaque carré couvert est soit gris, soit couleur du fond, jamais entre les deux (premier essai en dégradé lisse = trop « photo floue »).
- Animation en pause hors écran (IntersectionObserver) et figée si « réduire les animations » est activé.
- Fichiers : `js/sections/project-fog.js` (nouveau), `js/effects/dither.js` (export de la matrice `BAYER`), `js/sections/projects.js`, `css/sections/projects.css`, `index.html`, `CLAUDE.md`.
- La refonte des Projets est terminée.

## 2026-11-30 — Ajustements : sphère et bords des Projets

- **Sphère** : on la voyait encore sur les Projets en scrollant vite (le ressort de la dissolution traînait). La dissolution se fait maintenant pendant la pause de fin du Parcours (`dissolveStartAt` 1,5 → `dissolveEndAt` 1,05 dans `js/hero/scroll-progress.js`) et suit le scroll sans ressort (`js/hero/scene.js`). Seul le déplacement reste lissé.
- **Brouillard → effritement** : le brouillard gris faisait « 2 gros rectangles ». Remplacé par un effritement : les projets se dissolvent en carrés noirs (couleur du fond) près des bords, sur une bande plus étroite (14 % / 10 % sur mobile), avec un contour irrégulier qui dérive. Aucune forme visible, le fond reste noir. Fichier : `js/sections/project-fog.js`.

## 2026-11-30 — Polices, étape 1 : chargement local

- Duo choisi : **JetBrains Mono** (texte, étiquettes) + **Clash Display** (nom, grands titres : hero, étapes du Parcours, projets, Contact). Toutes deux de Fontshare, en version **variable** (un seul fichier = toutes les graisses, animables → pour la « vague de graisse » sur le nom).
- Chargement **en local** (choix : indépendance + vie privée) : `assets/fonts/` avec les licences (OFL pour JetBrains Mono, ITF FFL pour Clash Display, qui autorise l'auto-hébergement), déclarées dans `css/fonts.css`, préchargées dans `index.html` (`<link rel="preload">`).
- `css/base.css` : `--font-mono` / nouveau `--font-display` (l'ancien `--font-sans`, inutilisé, est supprimé).
- Avant cette étape, aucune police n'était chargée : le site utilisait la police monospace du système.
- Fichiers : `css/fonts.css` (nouveau), `assets/fonts/` (nouveau), `index.html`, `css/base.css`, `css/sections/hero.css`, `career.css`, `projects.css`, `CLAUDE.md`.

## 2026-11-30 — Polices, étape 2 : vague de graisse sur le nom

- Le titre du hero devient le nom. **Nom provisoire** « Victoire Delacour » (8 + 8 lettres comme le vrai, que je préfère ne pas mettre pour l'instant) → à remplacer dans `index.html`.
- **Vague de graisse** : le nom est découpé en une `<span>` par lettre ; à la souris, il est fin (250) et les lettres proches du curseur s'épaississent jusqu'à 700 (courbe douce sur 220 px), avec un suivi lissé. Sans souris (tactile) ou avec « réduire les animations » : graisse fixe 600.
- Positions des lettres mesurées une fois (et au redimensionnement / chargement de la police), pas à chaque image, pour que la vague ne « se poursuive » pas elle-même quand les lettres s'élargissent.
- Accessibilité : `aria-label` avec le nom complet sur le `<h1>`, lettres masquées aux lecteurs d'écran.
- Fichiers : `js/hero/name-weight.js` (nouveau), `js/main.js`, `index.html`, `css/sections/hero.css`, `CLAUDE.md`.

## 2026-11-30 — Lisibilité du hero + cadre de la page (logo, navigation, flèche)

- **Clairière** : derrière le nom et le sous-titre, la trame de la sphère se vide dans un rectangle arrondi au bord granuleux (shader `js/hero/dither-pass.js`, `setClearing()`), qui suit le texte au scroll. Sur mobile, le texte couvre presque toute la sphère → on l'**assombrit** seulement au lieu de la vider. Réglages `clearing…` dans le `CONFIG` de `js/hero/scene.js`.
- **Logo provisoire** en haut à gauche (`assets/icons/logo.svg` : losanges imbriqués, centre jaune ; sans initiales car le vrai nom n'est pas encore mis). Clic = retour en haut.
- **Navigation numérotée** (`01 Accueil · 02 Parcours · 03 Projets · 04 Contact`) : section courante en jaune avec un losange, libellé qui se décode au survol. **Mobile** : bouton « Menu » en haut à droite → liste plein écran (fermeture par le bouton, un lien ou Échap), la page ne défile plus derrière.
- **Flèche « remonter »** en bas à droite, apparaît après le hero.
- Premières **icônes Radix** (menu, fermer, flèche) collées en SVG dans `index.html` pour prendre la couleur du texte ; licence MIT dans `assets/icons/`.
- `scroll-behavior: smooth` désactivé si « réduire les animations ».
- Fichiers : `js/ui/nav.js`, `js/ui/back-to-top.js` (nouveau dossier `js/ui/`), `js/hero/dither-pass.js`, `js/hero/scene.js`, `js/main.js`, `index.html`, `css/layout.css`, `css/base.css`, `assets/icons/`, `CLAUDE.md`.
- **Ajustements nav** : numéros plus petits que les libellés (10 px, alignés sur la même ligne de texte). Le survol faisait un « flash » (tout le mot devenait des symboles d'un coup, qui paraissent plus denses) → nouvelle option `window` de `scrambleText()` : seuls 2 caractères brouillés balaient le mot, le reste reste lisible.
- **Flash au survol (vraie cause)** : les ligatures de JetBrains Mono fusionnaient certaines paires de symboles brouillés (`<=`, `->`, `++`…) en un seul glyphe plus large. Désactivées sur tout le site (`font-variant-ligatures: none` dans `css/base.css`).
- **Décalage au survol (suite)** : sur certains navigateurs, les symboles du brouillage n'ont pas exactement la largeur des lettres ; la nav étant calée à droite, « Contact » poussait tous les liens. Chaque libellé a maintenant une **largeur fixe** = son nombre de caractères (`--chars`, unité `ch`), sur ordinateur.

## 2026-11-30 — Licences : Clash Display remplacée par Epilogue

- Le dépôt GitHub sera **public** → priorité aux licences. Clash Display (licence ITF FFL) autorise l'usage sur son site mais **interdit la redistribution** (dont un dépôt public).
- Remplacée par **Epilogue** (Fontshare, licence **OFL** = libre, redistribuable avec sa licence), la plus proche visuellement parmi les polices OFL variables de Fontshare (comparées sur une planche : Space Grotesk, Archivo, Epilogue, Familjen Grotesk, Sora, Outfit). Graisse 100 → 900 : vague du nom réglée de 200 à 800.
- Le fichier Clash Display n'avait jamais été commité → rien à nettoyer dans l'historique git.
- Audit des licences du projet : Three.js (MIT), icônes Radix (MIT), JetBrains Mono (OFL), Epilogue (OFL) → tout est publiable, chaque licence est à côté de ses fichiers.
- Fichiers : `assets/fonts/epilogue/` (nouveau), `assets/fonts/clash-display/` (supprimé), `css/fonts.css`, `css/base.css`, `css/sections/hero.css`, `index.html`, `js/hero/name-weight.js`, `CLAUDE.md`.

## 2026-11-30 — Logo « TM » et planète topographique

- **Logo** : monogramme « TM » dans un losange (`assets/icons/logo.svg`), lettres dessinées en traits (pas de police nécessaire), T blanc et M jaune. Tout le logo tourne d'un quart de tour au survol (choix : lettres couchées pendant le survol).
- **Planète** (remplace la sphère aux 5 lignes ondulées) : `js/hero/planet.js` calcule une **altitude** pour chaque point avec un bruit 3D doux (graine `planetSeed`) → océans plats, continents qui montent progressivement depuis la côte, collines. Cette altitude sert deux fois : **relief** (la surface est poussée vers l'extérieur, 5 % du rayon max, « pas trop ») et **courbes de niveau** sur la texture (épaisseur constante, corrigée près des pôles où la carte dépliée est étirée).
- Premier essai : les courbes s'entassaient sur les côtes (terre qui montait à pic) → montée progressive (`landRise`).
- Génération ≈ 0,3 s au chargement (navigateur de test sans carte graphique).
- `js/hero/contour-texture.js` supprimé (remplacé). Fichiers : `js/hero/planet.js` (nouveau), `js/hero/scene.js`, `assets/icons/logo.svg`, `CLAUDE.md`.

## 2026-11-30 — Relief accentué et nouveau logo

- **Planète** : on ne voyait pas les hauteurs (« une boule avec des changements de couleur »). La trame en carrés de 4 px lisse les nuances d'éclairage d'un relief doux. Trois ajouts dans `js/hero/planet.js` :
  - **terrasses** : le relief monte en marches, une petite falaise à chaque courbe de niveau (comme une maquette en couches découpées) ;
  - **couleurs selon l'altitude** : océans sombres, terres de plus en plus claires vers les sommets ;
  - **ombrage (hillshade)** dessiné sur la carte, lumière venant du nord-ouest comme sur les cartes imprimées : chaque falaise a un côté clair et un côté sombre.
  Plus : relief 5 % → 12 % du rayon, lumière principale plus de côté, lignes un peu plus fines. Réglages dans le `CONFIG` de `js/hero/scene.js` (`terraceStrength`, `hillshade`, `oceanColor`, `lowLandColor`, `highLandColor`…).
- **Logo** : 4 pistes comparées sur une planche (ligature, trame, courbes, viseur). Choix : **viseur** — ligature « TM » (la barre du T coiffe le M, sa jambe descend au milieu) entourée de 4 chevrons jaunes aux sommets d'un losange, comme le viseur des Projets.
- **Falaise côtière** : les continents semblaient au niveau des océans → la terre démarre maintenant une marche au-dessus de la mer (`coastHeight: 0.25` dans le `CONFIG` de `scene.js`, transition très courte dans `createAltitude()` de `planet.js`). Réversible : `coastHeight: 0` = version précédente.

## 2026-11-30 — Décors cartographiques : repères de cadrage et coordonnées du curseur

- **Repères de cadrage** : 4 petits « L » gris aux coins de l'écran (fixes sur toute la page), comme les coins d'une carte imprimée.
- **Coordonnées du curseur** en bas à gauche : `X 0412 · Y 1840` (X depuis le bord gauche de la fenêtre, Y depuis le haut de la PAGE → change aussi au scroll). Souris uniquement (masqué sur écrans tactiles via `@media (hover: none)`), chiffres à largeur fixe.
- Note de test : le navigateur de test sans souris se déclare `hover: none` → affichage forcé pour vérifier.
- Fichiers : `js/ui/cursor-coords.js` (nouveau), `index.html`, `css/layout.css`, `js/main.js`, `CLAUDE.md`.

## 2026-11-30 — Sous-titre, section Contact et pied de page

- **Sous-titre du hero** → étiquette de carte en petites capitales : `DÉVELOPPEUR — LYON, FR — N 45°45′ E 4°50′` (ville et coordonnées PROVISOIRES). Chaque morceau reste entier ; sur mobile, un morceau par ligne sans tirets.
- **Contact (04)** = « destination » de l'itinéraire : barre `04 · CONTACT ── DESTINATION ── coordonnées`, grande phrase « Envie d'échanger ? » (texte actuel gardé, à la demande), e-mail en grand (soulignement jaune au survol) + bouton **Copier** (presse-papier, puis « Copié ! » décodé pendant 2 s ; si la copie est refusée, ouvre l'appli mail), lien GitHub avec icône. E-mail et adresse GitHub PROVISOIRES dans `index.html`.
- **Pied de page** façon légende de carte : `© 2026 TM ── barre d'échelle ── FAIT MAIN`, puis une ligne de crédits (polices OFL, Three.js MIT, Radix MIT) — bonne pratique de licences pour un dépôt public.
- Nettoyage : anciens styles inutilisés supprimés (`.section-title`, `.card`, `.tag`, `.link`, `.contact-text`, `.footer-text`).
- Fichiers : `index.html`, `css/sections/hero.css`, `css/sections/contact.css` (nouveau), `css/layout.css`, `css/base.css`, `js/sections/contact.js` (nouveau), `js/main.js`, `CLAUDE.md`.

## 2026-11-30 — Site bilingue français / anglais

- **Principe** : une seule page (pas de copie `en/index.html` à maintenir en double). Chaque texte de l'interface porte une clé `data-i18n="contact.title"` (ou `data-i18n-aria` pour les textes lus par les lecteurs d'écran) ; les traductions sont dans `data/i18n/fr.json` et `en.json`. Le JS remplace les textes sans recharger la page.
- **Données** (choix « champs bilingues ») : dans `career.json` / `projects.json`, un texte est soit une simple chaîne (identique dans les deux langues : noms propres, années…), soit `{ "fr": "…", "en": "…" }`. Ajouter un projet reste UN objet à UN endroit ; traduction manquante → le français s'affiche.
- **Langue au départ** : le choix mémorisé du visiteur, sinon la langue du navigateur (français → FR, autre → EN). L'attribut `lang` de la page suit (prononciation des lecteurs d'écran, référencement).
- **Sélecteur** `FR / EN` à la fin de la nav (langue active en jaune) ; sur mobile, sous les liens du menu plein écran.
- **Transition** : les textes courts visibles se décodent (scramble) ; les paragraphes changent directement. Les titres des projets non courants restent brouillés.
- Fichiers : `js/i18n.js` (nouveau), `js/ui/lang-switch.js` (nouveau), `data/i18n/fr.json` + `en.json` (nouveaux), `data/career.json`, `data/projects.json`, `index.html`, `css/layout.css`, `js/main.js`, `js/ui/nav.js`, `js/sections/career.js`, `js/sections/projects.js`, `js/sections/contact.js`, `js/effects/scramble.js` (nouveau `setText`), `js/data.js`, `CLAUDE.md`.
- Limite connue : avant que le JS se charge (une fraction de seconde), la page s'affiche en français.

## 2026-11-30 — Ménage : code et commentaires inutilisés

- Vérifié automatiquement : exports JS tous importés, imports tous utilisés, clés de `CONFIG` toutes lues, classes CSS toutes utilisées sauf une.
- Supprimé dans `css/base.css` : la classe `.visually-hidden` et 12 variables jamais lues (`--accent-dim`, `--fs-base`, `--fs-xl`, `--fs-3xl`, `--radius-*`, `--shadow-*`, `--z-modal`) — restes du tout premier design (cartes, ombres).
- Supprimé dans `css/layout.css` : deux règles `background: transparent` sans effet (déjà la valeur par défaut) ; l'avertissement « pas de fond sur Parcours/Projets » est gardé en commentaire.
- Commentaires corrigés : « (next step) » dans `scene.js`, en-tête de `planet.js` (falaise côtière, couleurs, ombrage), `--bg-elevated`, et 4 commentaires d'`index.html` (« fog » → bords qui s'effritent, e-mail présent 3 fois, lieu au lieu de ville, texte traduit).
- Supprimé `assets/icons/.gitkeep` (le dossier contient maintenant des fichiers ; celui de `assets/images/` reste, le dossier est vide).

## 2026-11-30 — Vérification des licences

- Inventaire des éléments tiers du dépôt : polices JetBrains Mono et Epilogue (OFL 1.1), Three.js (MIT, `vendor/three/LICENSE` + en-tête dans le code), Radix Icons (MIT, `assets/icons/RADIX-ICONS-LICENSE.txt`). Tout le reste (logo, planète, cartes générées, code) est fait maison. Crédits également affichés dans le pied de page.
- Corrigé : les `OFL.txt` fournis par Fontshare étaient abîmés (mots collés, mention de copyright déformée « Tyler FinckEtcetera Type Co », année 2026). Remplacés par les fichiers officiels des dépôts d'origine (« Copyright 2020 The … Project Authors »).
- Le dépôt n'a pas de licence propre : par défaut, le code reste « tous droits réservés ». Choix laissé à l'auteur.

## 2026-11-30 — README

- `README.md` (en anglais, page d'accueil du dépôt GitHub) : présentation, captures, technos et pourquoi, lancement en local, structure, **4 schémas Mermaid** (démarrage de la page, chaîne de rendu de la planète, chorégraphie du scroll, changement de langue), ajout d'un projet, section **« Built with an AI agent »** (aucune ligne écrite à la main, première utilisation de Claude Code CLI, objectifs et règles de travail), crédits et licences.
- Captures dans `docs/` (`screenshot-hero.png`, `screenshot-sections.png`), prises avec le nom provisoire : à refaire avec le vrai nom.
- Fichiers : `README.md`, `docs/` (nouveaux), `CLAUDE.md`.

## 2026-11-30 — Référencement (SEO)

- `index.html` (`<head>`) : vrai titre « Nom — Portfolio », description, adresse officielle (`canonical`), couleur de la barre mobile, favicon, balises **Open Graph / Twitter** (aperçu quand le lien est partagé) et petite fiche **JSON-LD « Person »** pour Google.
- Titre et description aussi dans `data/i18n/fr.json` / `en.json` (traduits au changement de langue).
- Nouveaux fichiers : `assets/icons/favicon.svg` (logo sur fond sombre, visible sur les onglets clairs), `assets/icons/apple-touch-icon.png` (180×180, écran d'accueil iPhone), `assets/images/og-image.png` (1200×630, capture du hero en français), `robots.txt`, `sitemap.xml`.
- Adresse du site retenue : `https://minepopthereal.github.io/Portefolio/` (GitHub Pages du dépôt « Portefolio »), écrite dans `index.html`, `robots.txt` et `sitemap.xml`.
- **Vie privée** (demande explicite) : aucun e-mail ni lien vers d'autres comptes (`sameAs`) dans les données pour les moteurs ; `robots.txt` interdit les robots d'entraînement d'IA (GPTBot, ClaudeBot, CCBot, Google-Extended…) sans effet sur Google/Bing. Limite : `robots.txt` n'est lu qu'à la racine d'un domaine, donc inactif tant que le site est sous `/Portefolio/`.
- Restent provisoires : le nom (chercher « Victoire Delacour » dans tout le projet : `index.html` et `data/i18n/`) et l'image d'aperçu (à refaire avec le vrai nom).

## 2026-11-30 — Vrai nom et e-mail protégé contre les robots

- Nom « Thibault Malpertu » mis partout (titre `<h1>`, balises SEO, `data/i18n/*.json`) ; commentaires « PLACEHOLDER » du nom retirés.
- E-mail de contact (alias « + » de Gmail) **jamais écrit en entier dans le HTML** : `index.html` ne contient que `data-user` et `data-domain` sur `.contact-email` ; `js/sections/contact.js` recolle l'adresse avec « @ » pour remplir le lien et le bouton Copier. Les robots qui lisent le HTML brut à la recherche de « quelque-chose@quelque-chose » ne la trouvent pas ; les visiteurs la voient normalement. Limite assumée : sans JavaScript, l'adresse n'apparaît pas (le site en dépend déjà pour tout le reste).
- `main.js` passe maintenant le bloc `#contact-email` (et non plus le bouton) à `initContact`.
- Captures refaites avec le vrai nom : `assets/images/og-image.png`, `docs/screenshot-hero.png`, `docs/screenshot-sections.png`. Note du README mise à jour (parcours et projets = contenu d'exemple).

## 2026-11-30 — Prénom seul, coordonnées de la France, lien GitHub

- Nom affiché réduit au **prénom « Thibault »** (titre `<h1>`, balises SEO et JSON-LD, `data/i18n/*.json`) : le nom de famille n'apparaît plus sur le site.
- Coordonnées du sous-titre du hero et de la barre Contact : `N 46°00′ E 2°00′` (point de référence habituel de la France). Les coordonnées des étapes du parcours (`data/career.json`) ne sont pas touchées : l'auteur remplira lui-même parcours et projets.
- Lien GitHub du Contact : `https://github.com/MinePopTheReal`.
- Captures refaites (`assets/images/og-image.png`, `docs/screenshot-hero.png`, `docs/screenshot-sections.png`).

## 2026-11-30 — Vrais projets

- `data/projects.json` remplacé par les vrais projets (descriptions FR/EN tirées des README des dépôts publics) : **Pac-Man** (Python/Pyglet, en binôme), **RAG Against the Machine** (BM25 + FAISS, reranking, LLM local via Ollama), **Call Me Maybe** (appel de fonctions avec Qwen3-0.6B, décodage contraint), **Codexion** (C, threads), **Inception** (Docker Compose, Bash — en cours) et **Simulation de fourmis** (C++, projet perso — en cours).
- Les deux projets en cours sont privés : `githubUrl: null`, donc non cliquables ; « En cours » est indiqué en début de description (le champ `year` reste un nombre, pas de changement de format).
- Ordre : projets terminés du plus récent au plus ancien, puis les projets en cours. Les doublons d'exemple (`mod-bot1`, `mod-bot2`) ont disparu avec les anciens projets.
- Capture `docs/screenshot-sections.png` refaite ; note du README : seul le parcours reste un exemple.

## 2026-11-30 — Ordre des projets, image Pac-Man, carte « Et bien plus »

- Nouvel ordre dans `data/projects.json` : RAG Against the Machine, Inception, Codexion, Call Me Maybe, Simulation de fourmis, Pac-Man.
- Ajout d'une 7e carte **« Et bien plus » / « And much more »** (id `more-on-github`) : tous les projets ne sont pas sur le site, lien vers le profil GitHub. C'est un projet comme les autres dans le JSON (pas de code ajouté) ; `year: null` → pas d'année affichée.
- Image du Pac-Man : `assets/images/pac-man.png`, tirée d'une image du GIF de démo du dépôt (`docs_assets/pacman_preview.gif`, frame 100 = labyrinthe avec les fantômes). Recadrée sur le labyrinthe seul, puis **murs éclaircis et épaissis** (canal le plus lumineux + dilatation, ImageMagick) : les murs bleus d'origine, fins et sombres, disparaissaient au tramage.
- Capture `docs/screenshot-sections.png` refaite.

## 2026-11-30 — Fly-in, et SEO poussé au maximum

- Projets : ajout de **Fly-in** (2e position ; simulation de drones, Dijkstra, visualisation 3D Ursina ; image `assets/images/fly-in.jpg` recadrée depuis la capture du dépôt, en JPEG : 60 Ko au lieu de 356 Ko). **A-Maze-ing** est cité dans la description du Pac-Man (générateur de labyrinthes) plutôt qu'en carte séparée.
- **Une adresse par langue** : `?lang=fr` / `?lang=en`. `js/i18n.js` lit la langue dans l'adresse en priorité (puis choix enregistré, puis navigateur), l'écrit dans l'adresse au clic sur FR/EN (`history.replaceState` : pas de rechargement, pas d'étape « Retour » en plus), et règle l'adresse officielle (`<link rel="canonical">`) selon l'adresse ouverte. Une visite simple de l'adresse de base n'est pas modifiée.
- `index.html` : canonical fixe remplacé par 3 liens `hreflang` (fr, en, x-default) ; JSON-LD enrichi de `knowsAbout` (technos). `sitemap.xml` : les 3 adresses avec leurs versions de langue et `lastmod`.
- **Vitesse** : Three.js remplacé par sa version minifiée (même version 0.187.0, minifiée par jsDelivr, en-tête de licence MIT conservé) : 195 Ko compressés au lieu de 422 Ko. Import map mise à jour, anciens fichiers supprimés.
- Vérifié : les 3 adresses, la canonical, le changement de langue, la planète (rendu identique), 8 projets.

## 2026-11-30 — Nom complet partout

- « Thibault Malpertu » dans le `<h1>` (remis par l'auteur), le titre de l'onglet, la description, les balises de partage (Open Graph), la fiche JSON-LD (avec `givenName` / `familyName`) et `data/i18n/*.json`. Décision : être trouvable par son nom complet (principal intérêt du SEO pour un portfolio).
- Image d'aperçu `assets/images/og-image.png` et captures du README (`docs/`) refaites avec le nom complet.

## 2026-11-30 — Footer sans « Fait main »

- Retiré « Fait main » / « Handmade » du pied de page (`index.html`) et la clé `footer.handmade` des deux dictionnaires : faux, le site a été entièrement codé avec l'IA (cohérence avec le README). Il reste « © 2026 TM » à gauche et l'échelle à droite, puis les crédits.
- Coordonnées : on garde `N 46°00′ E 2°00′` (centre de la France, rien de personnel).
- E-mail : options présentées pour une adresse de redirection (nom de domaine + redirection, SimpleLogin, DuckDuckGo, Firefox Relay) ; à créer par l'auteur, puis seuls `data-user` / `data-domain` seront à changer.

## 2026-11-30 — Coordonnées et nouvelle adresse e-mail

- Coordonnées : toutes les étapes du parcours (`data/career.json`) à `N 46°00′ E 2°00′` (centre de la France), comme le hero et la barre Contact : aucune ville réelle affichée.
- E-mail de contact remplacé par l'adresse « pro » de l'auteur (alias « +pro »), toujours en deux morceaux `data-user` / `data-domain` dans `index.html`.
- Confidentialité : l'ancienne adresse, écrite en entier dans ce journal (public), en a été retirée. Règle : **ne jamais écrire l'adresse en entier** dans un fichier du dépôt.
- Affichage : adresse plus longue → taille de texte mobile un peu réduite (`clamp(1rem, 4.6vw, 2.5rem)` dans `css/sections/contact.css`) ; `<wbr>` après le « @ » (ajouté par `contact.js`) pour que, sur un écran très étroit (320 px), la coupure se fasse là et pas au milieu d'un mot ; `overflow-wrap: anywhere` en sécurité. Vérifié à 320, 375, 768 et 1440 px.

## 2026-11-30 — Vérification finale avant mise en ligne

- README : retiré la note « parcours = contenu d'exemple » (le parcours est maintenant réel).
- Constaté (modifs de l'auteur, conservées) : images des projets retirées (`image: null` partout → cartes générées), `pac-man.png` supprimé, Fly-in déplacé en 7e position, faute du parcours corrigée.
- Plus aucun texte provisoire dans le site (nom, e-mail, GitHub, coordonnées, projets, parcours).
