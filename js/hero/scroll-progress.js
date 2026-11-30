/* ============================================================
   SCROLL PROGRESS — turns the page's scroll position into simple
   numbers from 0 to 1 that drive the sphere's choreography.

   This file knows about the PAGE (where the sections are);
   scene.js only knows about the 3D. Each side stays simple.

     travel   0 → 1 : from the top of the page until the Career section
                      is well into the window (sphere slides right)
     (pause)          the sphere stays half visible while reading Career
     dissolve 0 → 1 : during the end pause of Career (just before Projects
                      comes up from the bottom of the window), the sphere
                      dissolves into the dither grain
   ============================================================ */

/* ------------------------------------------------------------
   SETTINGS
   ------------------------------------------------------------ */
// Positions are a share of the window height, measured from the top of the
// window: 0 = top edge, 0.5 = middle, 1 = bottom edge, above 1 = still below
// the window (1.5 = half a screen under its bottom edge).
const CONFIG = {
    // The sphere has finished sliding right when the top of Career is here
    travelEndAt: 0.3,
    // The sphere starts / finishes dissolving when the top of Projects is here.
    // Both are above 1: it is fully gone before Projects enters the screen.
    // (Career's end pause is 0.6 screen long, see js/sections/career.js.)
    dissolveStartAt: 1.5,
    dissolveEndAt: 1.05,
};

const careerSection = document.getElementById('career');
const projectsSection = document.getElementById('projects');

/**
 * Keeps a number between 0 and 1.
 * @param {number} value
 * @returns {number}
 */
function clamp01(value) {
    return Math.min(1, Math.max(0, value));
}

/**
 * Smooth "ease in-out" curve: starts slowly, speeds up, slows down at the end.
 * Makes scroll-driven movements feel less mechanical.
 * @param {number} t - 0 → 1
 * @returns {number} 0 → 1
 */
function easeInOut(t) {
    return t * t * (3 - 2 * t);
}

/**
 * Reads the current scroll position and returns the choreography progress.
 * Called every frame: offsetTop values are re-read each time, because the
 * sections' positions change when the JSON content is loaded.
 * @returns {{ travel: number, dissolve: number }}
 */
export function getScrollProgress() {
    if (!careerSection || !projectsSection) return { travel: 0, dissolve: 0 };

    const scrollY = window.scrollY;               // how far the page is scrolled (px)
    const windowHeight = window.innerHeight;

    // offsetTop = distance from the top of the page to the top of the section.
    // "Section top at X% of the window" happens when scrollY = offsetTop - X × windowHeight.
    const travelEnd = careerSection.offsetTop - windowHeight * CONFIG.travelEndAt;
    const travel = clamp01(scrollY / travelEnd);

    const dissolveStart = projectsSection.offsetTop - windowHeight * CONFIG.dissolveStartAt;
    const dissolveEnd = projectsSection.offsetTop - windowHeight * CONFIG.dissolveEndAt;
    const dissolve = clamp01((scrollY - dissolveStart) / (dissolveEnd - dissolveStart));

    return { travel: easeInOut(travel), dissolve };
}
