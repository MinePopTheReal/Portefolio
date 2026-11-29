/* ============================================================
   MAIN — entry point: starts the 3D scene, loads the data and renders every section
   Loaded with <script type="module">, so:
   - it can import the other files (import ... from './x.js')
   - it runs automatically once the HTML is parsed (no DOMContentLoaded needed)
   ============================================================ */
import { loadData } from './data.js';
import { renderCareer } from './sections/career.js';
import { renderProjects } from './sections/projects.js';
import { initScene } from './hero/scene.js';
import { initDotGrid } from './hero/dot-grid.js';

/**
 * Starts the 3D background. Wrapped in try/catch: if the browser can't do
 * WebGL (very old device, disabled GPU), the rest of the site still works.
 */
function startScene() {
    const canvas = document.getElementById('scene-canvas');
    if (!canvas) return;

    try {
        initScene(canvas);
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

    // Load both files at the same time (faster than one after the other)
    const [career, projects] = await Promise.all([
        loadData('career.json'),
        loadData('projects.json'),
    ]);

    renderCareer(career);
    renderProjects(projects);
}

init();
