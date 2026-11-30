/* ============================================================
   MAIN — entry point: starts the 3D scene, loads the data and renders every section
   Loaded with <script type="module">, so:
   - it can import the other files (import ... from './x.js')
   - it runs automatically once the HTML is parsed (no DOMContentLoaded needed)
   ============================================================ */
import { loadData } from './data.js';
import { initCareer } from './sections/career.js';
import { initProjects } from './sections/projects.js';
import { initScene } from './hero/scene.js';
import { initDotGrid } from './hero/dot-grid.js';
import { initNameWeight } from './hero/name-weight.js';
import { initNav } from './ui/nav.js';
import { initBackToTop } from './ui/back-to-top.js';
import { initCursorCoords } from './ui/cursor-coords.js';
import { initContact } from './sections/contact.js';

/**
 * Starts the 3D background. Wrapped in try/catch: if the browser can't do
 * WebGL (very old device, disabled GPU), the rest of the site still works.
 */
function startScene() {
    const canvas = document.getElementById('scene-canvas');
    if (!canvas) return;

    try {
        // The hero text gets a "clearing" in the sphere's squares (readability)
        initScene(canvas, { clearingElement: document.querySelector('.hero-content') });
    } catch (error) {
        console.warn('3D scene disabled:', error);
        canvas.remove();
    }
}

async function init() {
    startScene();

    // Background dots of the hero (plain 2D canvas, works even without WebGL)
    const dotsCanvas = document.getElementById('hero-dots');
    if (dotsCanvas) initDotGrid(dotsCanvas);

    // Site header navigation and the back-to-top arrow
    const nav = document.getElementById('nav');
    if (nav) initNav(nav);
    const backToTop = document.getElementById('back-to-top');
    if (backToTop) initBackToTop(backToTop);
    const cursorCoords = document.getElementById('cursor-coords');
    if (cursorCoords) initCursorCoords(cursorCoords);
    const copyButton = document.getElementById('contact-copy');
    if (copyButton) initContact(copyButton);

    // Weight wave on the name (letters get bolder near the mouse)
    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) initNameWeight(heroTitle);

    // Load both files at the same time (faster than one after the other)
    const [career, projects] = await Promise.all([
        loadData('career.json'),
        loadData('projects.json'),
    ]);

    initCareer(career);
    initProjects(projects);
}

init();
