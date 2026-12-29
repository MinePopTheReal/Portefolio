# Project context

I'm building my personal portfolio. I'm a total beginner in web development.

Stack: plain HTML / CSS / JavaScript (ES modules), no framework, no build step.
Libraries are OK when they bring real value (Three.js is approved for the 3D
scene), but each one must be validated with me first.

```
index.html            page structure (French content) + SEO tags in <head> (title, description,
                      hreflang fr/en, favicon, Open Graph preview, JSON-LD Person: no e-mail / sameAs on purpose)
robots.txt, sitemap.xml  for crawlers (AI-training bots disallowed); site address
                      https://minepopthereal.github.io/Portefolio/ also written in index.html
css/
  fonts.css           @font-face of the local variable fonts (JetBrains Mono, Epilogue)
  base.css            design tokens (CSS variables in :root), reset, utilities, shared components
                      (incl. .section-bar: the "0N · SECTION ── 01/04 ── info" top bar)
  layout.css          site header (logo + numbered nav + mobile menu), back-to-top arrow,
                      map frame corner marks, cursor coordinates readout,
                      section spacing, footer (map legend: ©, scale bar, credits)
  sections/*.css      one file per section (hero, career, projects, contact)
js/
  main.js             entry point (<script type="module">), wires everything
  data.js             loadData(fileName): fetches a JSON file from data/
  i18n.js             FR/EN on one page: [data-i18n="key"] / [data-i18n-aria] texts from data/i18n/*.json,
                      t(key), pick(field) for bilingual data, onLanguageChange(); language = saved choice
                      or browser language, switch without reload (short texts scramble);
                      one address per language (?lang=fr / ?lang=en, written on switch) + canonical set here
  sections/career.js  Career "map itinerary" pinned while scrolling (initCareer, own CONFIG)
  sections/projects.js Projects square carousel pinned while scrolling (initProjects, own CONFIG)
  sections/contact.js  e-mail rebuilt from data-user + data-domain (anti-spam: never written whole
                      in the HTML) + "Copier" button (clipboard + scramble "Copié !")
  sections/project-visual.js  dithered picture in each project square: image converted on the fly,
                      or generated topographic map (seeded by the project's id) when image is null
  sections/project-fog.js  projects "crumble" into the background near the screen edges (Canvas 2D, own CONFIG)
  ui/nav.js           numbered nav: current section highlighted, label scramble on hover, mobile full-screen menu
  ui/lang-switch.js   "FR / EN" buttons at the end of the nav (in the full-screen menu on mobile)
  ui/back-to-top.js   shows the bottom-right arrow once the hero is scrolled past
  ui/cursor-coords.js bottom-left mouse readout "X 0412 · Y 1840" (Y from the top of the page; mouse only)
  effects/scramble.js scrambleText / garbleText: reusable "decoding" text effect
  effects/dither.js   drawDithered(canvas, brightness, ...): Bayer dithering on a 2D canvas (same look as the sphere)
  hero/scene.js       3D scene (Three.js), settings in its CONFIG object
  hero/dither-pass.js converts the rendered 3D scene into a grid of dithered squares (shader)
  hero/planet.js      planet: soft continents (3D noise, seeded) raised as relief + real contour lines
                      on its texture, both from the same altitude function (settings in scene.js CONFIG)
  hero/dot-grid.js    hero background dot grid pushed by a shield around the cursor (Canvas 2D, own CONFIG)
  hero/pointer.js     shared mouse position (mouse only, ignored on touch screens)
  hero/name-weight.js  "weight wave" on the name: letters near the mouse get bolder (variable font, own CONFIG)
  hero/scroll-progress.js  scroll position → travel / dissolve progress (0 → 1), timing settings
data/
  career.json         { type: "education"|"experience", title, organization, period, coordinates, description }
                      (displayed in the file's order: oldest first; coordinates e.g. "N 45°45′ E 4°50′")
  projects.json       { id, title, description, image (path or null), tags[], githubUrl, year }
  i18n/fr.json, en.json  dictionaries of the interface texts (same keys in both files)
                      Any text field of career/projects may be a plain string (same in every
                      language) or { "fr": "…", "en": "…" } (French used if a language is missing)
assets/images (og-image.png = 1200×630 link-preview screenshot), assets/icons (favicon.svg = logo on a dark square, apple-touch-icon.png 180×180; logo.svg = "TM" ligature inside 4 yellow viewfinder chevrons; Radix icons are inline SVG in index.html, MIT license file here)
assets/fonts/        local font files (woff2) + their licenses (all OFL)
vendor/three/         local copy of Three.js 0.187.0, minified (three.module.min.js + three.core.min.js,
                      loaded via the import map in index.html)
README.md             public presentation (English): tech stack, Mermaid diagrams, AI-agent note, credits
docs/                 README screenshots; release.md / release.fr.md: publish the image, leave GitHub Pages
Dockerfile, container/  the site as an image with its web server (Caddy), to host it on my Raspberry Pi later;
                      GitHub Pages does not use them. SITE_ADDRESS in Dockerfile = address written in the image.
                      The import map of index.html is allowed by its hash in container/Caddyfile
.github/              builds and checks the image on every push, publishes it signed on a vX.Y.Z tag
JOURNAL.md            development log (see workflow below)
```

Content lives in the JSON files only — adding a project = adding one object
to `data/projects.json`. No admin page / backend for now.

The site must be served through a local server (e.g. `python -m http.server`)
because `fetch()` doesn't work on `file://`.

## Art direction

Dithered pixel-grid mood ("1-bit" / ordered Bayer dithering: small squares,
gray shades pierced by black squares — see `reference.png` at the root),
black and white, with yellow as the only accent color. Cartographic /
topographic touches: contour lines, discreet labels (coordinates, section
numbers 01, 02…). Signature effects: the mouse acts as a light source on
the scene, and an invisible "shield" around the cursor pushes the hero's
background dots away (they spring back elastically). The mood must stay sober and elegant, not
flashy or overloaded.

References for the general tone: Christen Dijoux's portfolio
(christendijoux.com) and the portfolios featured on awwwards.com.

## Functional goals

- Present my career path (education, experience) visually, not as a plain
  list / classic resume.
- Present my projects in a nice, interactive and playful way. Important: my
  projects are not web projects (no live clickable demo), so the staging must
  make them interesting to look at without direct interaction (e.g. stylized
  screenshots, mini-animations, original visual cards).
- Overall goal: an aesthetic "wow" effect as much as content.

## Roadmap (direction, not immediate tasks)

These are the big pieces I want to head towards. Don't start any of them
without me asking; each one must go through the clarification step first.

1. **3D dithered scene (Three.js)** — done (fine-tuning possible). A planet with soft
   continents and real contour lines following the altitude, like a 3D
   topographic map: terraced relief (a small cliff at each contour level,
   like a layered model), colors by altitude and hillshade on the map so the
   height reads through the dithering (seed in CONFIG picks the continents). The scene is
   rendered by Three.js, then a shader turns its brightness into a grid of
   dithered squares. Done: hero background dot grid (24px, fades out
   towards the bottom, scrolls with the hero) pushed by a shield around the
   cursor; mouse light + slight tilt of the sphere; yellow ring of dots at
   the shield's edge (yellow only there), with a fading trail. On scroll:
   the sphere spins half a turn around its vertical axis, slides right (half
   visible on Career, same size), pauses, then dissolves into the dither
   pattern during Career's end pause (fully gone before Projects enters,
   dissolve follows the scroll with no spring lag); every section at least full-screen height;
   Career and Projects have transparent backgrounds (the 3D layer is behind
   the content). Mobile: fixed light, the sphere fits the screen and gets
   smaller as it slides right. The Career redesign must keep the right side
   of the screen free for the half-visible sphere.
2. **Redesign of the Projects and Career sections** — awwwards-level.
   Career: done — "map itinerary" pinned on screen (CSS sticky) while
   scrolling: a dashed line fills in yellow and reveals steps one by one
   (scramble effect), top bar "02 · PARCOURS — 02/04 — coordinates of the
   current step", descriptions open on hover (desktop) / click (all),
   content on the left ~58% (sphere on the right). Projects: done —
   carousel pinned on screen (CSS sticky), scroll slides it one project at a
   time with a spring; 3 square projects visible (1 on mobile), current one
   centered, neighbors dimmed; top bar "03 · PROJETS — 02/03 — year"; scale
   bar with one tick per project; hover = yellow viewfinder corners + title
   scramble + "GitHub ↗"; click opens githubUrl (not clickable without one).
   Titles of non-current projects stay scrambled. Dithered images
   (automatic conversion, generated topographic map when image is null),
   projects "crumble" into the black background near both screen edges
   (dithered, irregular, slowly drifting edge — no gray fog band). Done (fine-tuning possible).
3. **Fonts & icons** — fonts from Fontshare (fontshare.com), UI icons from
   Radix Icons (tech logos would rather come from Simple Icons). Dynamic
   typography on key words (e.g. my first/last name) that switches to another
   font on hover, or similar (variable-font animation or ASCII scramble).
   Done: JetBrains Mono (text, labels) + Epilogue (name, big titles),
   both variable and OFL-licensed (the repo will be public: only fonts/assets
   whose license allows redistribution may be committed), self-hosted in assets/fonts; "weight wave" on the name
   (thin by default, bolder near the mouse; fixed weight on touch screens).
   Name: full name "Thibault Malpertu" (h1, SEO tags in <head>, data/i18n/*.json).
   Hero text readability: a "clearing" in the sphere's dither behind the
   text (squares removed on desktop, only darkened on mobile).
   Icons: started (Radix menu / close / arrow-up for the header and the
   back-to-top arrow). Logo top-left: "TM" ligature in yellow viewfinder chevrons (diamond), turns a quarter on hover.
4. **Admin page — postponed.** The site is static; a real login needs a
   backend. For now projects are added by editing `data/projects.json`.

## Maintainability constraint (top priority)

- I must be able to add a new project easily later, without touching the
  site's general logic — e.g. through a single data file (JSON/array) that I
  edit, not by duplicating HTML by hand. If you propose a structure, check
  that adding a project takes only a few lines.
- The code must be clean, well organized into logical files/folders, and
  readable: I must be able to pick it up again after several weeks without
  re-explaining everything. No "works but unreadable" code.

# Mandatory workflow

ALWAYS follow this process, without exception, even for a change that seems
small:

1. **Before writing any code for a part of the site** (a section, a
   component, an animation...), we define together precisely what we want:
   expected behavior, look, limits. If my request is vague or ambiguous, ask
   clarifying questions BEFORE coding. Never assume a need I haven't
   expressed.

2. **Go step by step.** One step = one coherent, testable piece (e.g. "the
   HTML structure of the hero section", not "the whole site at once"). Don't
   bundle several unrequested steps into one answer.

3. **After each step, explain what you did** in simple language, without
   unexplained jargon:
   - Which files you created/modified
   - What this code concretely does (not line by line, but "what it's for")
   - Why you chose this approach over another, if relevant
   - Where to go and what to change if I want to tinker with this specific
     point (e.g. "the accent color is defined at line X of style.css, just
     change this value")

4. **Comment the code you write** so it stays understandable even if I don't
   grasp all the syntax — these comments are my reference documentation.

5. **Keep `JOURNAL.md` at the project root up to date.** After each step, add
   a short entry: date, what was done, files involved, decisions made.

6. **Keep it simple.** No complex frameworks/libraries I couldn't maintain
   alone. If a simpler solution exists, even if slightly less "perfect",
   explain the trade-off and let me choose.

7. Before any structural decision (adding a library, changing the file
   architecture, changing the data format, etc.), ask me for confirmation and
   explain the trade-off in one or two sentences.

8. **Push back.** If I'm heading towards something unrealistic, too complex
   for my level, insecure or a bad idea, tell me clearly and propose an
   alternative before doing anything.

## Language

- Code, comments, variable/function/file names: **English**.
- Explanations to me in the conversation: **French**.
- `JOURNAL.md`: French.

## Git

- You may commit and push finished work, under my git identity only, on a
  branch made from `develop`. I open and merge the pull requests myself.
- **Never commit or push to `master`**: GitHub Pages publishes it as my public
  site. Never rewrite the history.

# Teaching

I want to improve at web development during this project, not just get a
finished result. So at each step, in addition to explaining what you did:

- Slip in 1 to 3 relevant best practices or tips related to what we just did
  (e.g. why split this CSS file, why this naming convention, a common pitfall
  at this level). Keep it short and tied to the current step, not a full
  theory lesson.
- If you spot a bad practice in one of my requests, tell me and explain the
  alternative before doing it.
