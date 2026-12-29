<p align="center">
  <img src="docs/Portefolio.png" alt="Portefolio" width="100%">
</p>

A personal portfolio designed like a **1-bit printed map**: a 3D planet rendered
as ordered (Bayer) dithering, contour lines, coordinates, section numbers —
black and white, with yellow as the only accent color.

![Hero: a dithered 3D planet with contour lines behind the name](docs/screenshot-hero.png)

![Career itinerary and Projects carousel](docs/screenshot-sections.png)

---

## Table of contents

- [Highlights](#highlights)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
  - [Page start-up](#1-page-start-up)
  - [The 3D planet, from noise to dithered squares](#2-the-3d-planet-from-noise-to-dithered-squares)
  - [Scroll choreography](#3-scroll-choreography)
  - [Content and translations](#4-content-and-translations)
- [Adding a project](#adding-a-project)
- [Built with an AI agent](#built-with-an-ai-agent)
- [Credits and licenses](#credits-and-licenses)

---

## Highlights

- **3D dithered planet** (Three.js + a custom GLSL shader): procedural continents,
  terraced relief, real contour lines, hillshading. The mouse acts as a light source.
- **Scroll choreography**: the planet spins, slides to the right, then dissolves
  into the dither pattern as you read the career path.
- **Career "map itinerary"**: a pinned section where a dashed route fills in yellow
  and reveals each step with a text "decoding" effect.
- **Projects carousel**: pinned, scroll-driven, with a spring; each project gets a
  dithered picture (or a generated topographic map) and crumbles into the background
  near the screen edges.
- **Small details**: background dots pushed away by an invisible shield around the
  cursor, a "weight wave" on the name (variable font), live cursor coordinates,
  map-frame corner marks, a map-legend footer.
- **Bilingual (FR / EN)** without reloading, language picked from the browser and remembered;
  each language also has its own address (`?lang=fr` / `?lang=en`) for search engines.
- **Accessible and light**: `prefers-reduced-motion` respected, screen-reader labels,
  keyboard focus, no framework, no build step.

## Tech stack

| Area | Choice | Why |
|---|---|---|
| Structure / style / logic | Plain **HTML, CSS, JavaScript (ES modules)** | No framework and no build step: the code runs as written, easy to maintain alone |
| 3D | **[Three.js](https://threejs.org/) 0.187.0**, vendored (minified) in `vendor/three/` | Loaded through an *import map*, no npm needed |
| Dithering | **GLSL shader** (WebGL 2) + **Canvas 2D** | The 3D scene is dithered on the GPU; project pictures, dots and edges on 2D canvases |
| Fonts | **JetBrains Mono** + **Epilogue** (variable, self-hosted, OFL) | Monospace for map labels; a variable display font for the animated name |
| Icons | **[Radix Icons](https://www.radix-ui.com/icons)** (inline SVG) | Inherit the text color, no icon font |
| Content | **JSON files** in `data/` | Adding a project = adding one object |
| Local server | `python -m http.server` | `fetch()` doesn't work on `file://` |

## Run it locally

```bash
git clone <this repository>
cd portefolio
python -m http.server 8000
# then open http://localhost:8000
```

Any static server works (VS Code Live Server, `npx serve`, …).
Opening `index.html` directly does **not** work: the browser blocks `fetch()` on local files.

## Project structure

```
index.html              page structure (texts marked with data-i18n) + SEO tags
robots.txt, sitemap.xml for search engines (AI-training crawlers disallowed)
css/
  fonts.css             @font-face of the local fonts
  base.css              design tokens (CSS variables), reset, shared components
  layout.css            header, nav, frame marks, cursor readout, footer
  sections/             one file per section (hero, career, projects, contact)
js/
  main.js               entry point: wires everything
  data.js               loads a JSON file from data/
  i18n.js               FR / EN translations
  hero/                 3D scene, planet, dither shader, dot grid, name weight wave
  sections/             career, projects (+ visuals, crumbling edges), contact
  ui/                   nav, language switch, back-to-top, cursor coordinates
  effects/              reusable effects: text scramble, 2D dithering
data/
  career.json           career steps
  projects.json         projects
  i18n/fr.json, en.json interface texts
assets/                 fonts (+ licenses), icons, images
vendor/three/           local copy of Three.js (+ its license)
Dockerfile, container/  the site as an image with its web server, to host it elsewhere (docs/release.md)
docs/                   README screenshots, release guide
JOURNAL.md              development log (in French): every step and decision
```

Every tunable value (speeds, sizes, colors, timings) sits in a `CONFIG` object at the
top of its JS file, or in a CSS variable in `css/base.css`.

## How it works

### 1. Page start-up

`index.html` loads a single module, `js/main.js`. Everything that doesn't need data
starts right away; the sections built from JSON wait for their data **and** the
translations, loaded in parallel.

```mermaid
flowchart TD
    A["index.html"] --> B["main.js"]
    B --> C["3D scene<br/>(scene.js)"]
    B --> D["Hero dot grid, name weight wave"]
    B --> E["Nav, language switch,<br/>back-to-top, cursor coordinates, copy button"]
    B --> F{"Load in parallel"}
    F --> G["data/career.json"]
    F --> H["data/projects.json"]
    F --> I["i18n: pick language,<br/>load data/i18n/*.json"]
    G & H & I --> J["Build Career and Projects"]
    C -.->|"WebGL unavailable"| K["Canvas removed,<br/>the rest of the site still works"]
```

### 2. The 3D planet, from noise to dithered squares

A single **altitude function** (3D value noise, seeded) drives both the **shape** and
the **texture** of the planet, so contour lines always match the relief. Three.js renders
the lit planet into a tiny off-screen image (one pixel per final square), then a shader
turns each pixel's brightness into a lit or empty square using a 4×4 Bayer matrix.

```mermaid
flowchart LR
    N["Seeded 3D noise"] --> ALT["altitude(x, y, z)"]
    ALT --> GEO["Geometry<br/>vertices pushed outwards,<br/>terraced"]
    ALT --> TEX["Texture<br/>colors by altitude,<br/>hillshade, contour lines"]
    GEO & TEX --> R["Three.js render<br/>lit by the mouse light"]
    R --> RT["Small render target<br/>1 pixel = 1 square"]
    RT --> SH["Dither shader<br/>brightness vs Bayer threshold"]
    SH --> OUT["Grid of squares<br/>on the full-screen canvas"]
```

The shader also handles two extras: a **clearing** behind the hero text (squares removed
around it for readability) and the **dissolve** on scroll (squares switched off
progressively).

### 3. Scroll choreography

The Career and Projects sections are taller than the screen; their content is pinned with
CSS `position: sticky` while the page scrolls past. JavaScript only reads the scroll
position and turns it into progress values between 0 and 1.

```mermaid
flowchart TD
    S["window scroll"] --> P["scroll-progress.js<br/>travel 0→1, dissolve 0→1"]
    P -- "travel (smoothed by a spring)" --> T["Planet spins half a turn<br/>and slides to the right"]
    P -- "dissolve (follows the scroll directly)" --> DS["Planet dissolves into the pattern<br/>before Projects arrives"]
    S --> CA["career.js<br/>fills the route, reveals steps"]
    S --> PR["projects.js<br/>picks the current project,<br/>spring slides the carousel"]
    S --> NV["nav.js<br/>highlights the current section"]
```

Springs are frame-rate independent and snap to their target once close, so nothing
keeps drifting by a fraction of a pixel. With `prefers-reduced-motion`, movements jump
directly to their final state.

### 4. Content and translations

Interface texts carry a key (`data-i18n="contact.copy"`) resolved from
`data/i18n/fr.json` / `en.json`. In the data files, any text field is either a plain
string (same in every language) or `{ "fr": "…", "en": "…" }`.

```mermaid
sequenceDiagram
    actor V as Visitor
    participant LS as Language switch
    participant I as i18n.js
    participant P as Page texts
    participant S as Career / Projects
    V->>LS: clicks "EN"
    LS->>I: setLanguage("en")
    I->>I: load en.json (once), save the choice
    I->>P: replace texts (short ones "decode"), update lang attribute
    I-->>S: "languagechange" callbacks
    S->>S: re-pick the bilingual fields in place
```

Missing translation → French is used; missing key → the key itself is displayed, so typos
are easy to spot.

## Adding a project

Add one object to `data/projects.json` — no HTML or JS to touch:

```json
{
    "id": "my-project",
    "title": { "fr": "Mon projet", "en": "My project" },
    "description": { "fr": "Ce qu'il fait…", "en": "What it does…" },
    "image": "assets/images/my-project.png",
    "tags": ["Rust", "WebGPU"],
    "githubUrl": "https://github.com/<user>/my-project",
    "year": 2026
}
```

- `image` is converted to dithering automatically; with `null`, a unique topographic map
  is generated from the `id`.
- Without `githubUrl`, the project is simply not clickable.

Career steps work the same way in `data/career.json`.

## Built with an AI agent

**I didn't write a single line of code in this project myself.**

It was my first time working with an AI coding agent,
[Claude Code](https://www.anthropic.com/claude-code) (CLI). The goal was threefold:

1. **Discover the tool** and how far an agent can go on a real, design-heavy project.
2. **Write zero lines myself** and still ship the project quickly.
3. **Understand everything that was built**, thanks to the agent's explanations.

To keep control over the result rather than just accept code, I set strict rules in
[`CLAUDE.md`](CLAUDE.md), the agent's instruction file:

- **Clarify before coding**: each part of the site was discussed first (behavior, look,
  limits), often by comparing several visual options before choosing one.
- **One small, testable step at a time**, followed by an explanation in plain language:
  which files changed, what the code does, why this approach, and where to tweak it.
- **Commented code** and a **development log** ([`JOURNAL.md`](JOURNAL.md), in French)
  recording every step and decision.
- **I review and commit everything myself**: the agent never commits or pushes.
- **Push back**: the agent had to warn me about bad ideas, too-complex solutions or
  license problems (for example, it flagged a font whose license forbids redistribution
  in a public repository, which led to switching fonts).

The result: a project shipped fast, whose code I can read, explain and modify — and
a lot learned about web development along the way.

## Credits and licenses

Third-party assets keep their own licenses, included in the repository:

| Asset | Author | License | File |
|---|---|---|---|
| JetBrains Mono | The JetBrains Mono Project Authors | SIL OFL 1.1 | `assets/fonts/jetbrains-mono/OFL.txt` |
| Epilogue | The Epilogue Project Authors (Etcetera Type Co) | SIL OFL 1.1 | `assets/fonts/epilogue/OFL.txt` |
| Three.js 0.187.0 | Three.js Authors | MIT | `vendor/three/LICENSE` |
| Radix Icons | WorkOS | MIT | `assets/icons/RADIX-ICONS-LICENSE.txt` |

The logo, the planet, the generated maps and all the code are original to this project.
No license is granted for the project's own code yet (all rights reserved by default).
