/* ============================================================
   PROJECT FOG — the projects "crumble" into the black background near
   the left and right edges of the screen (used by js/sections/projects.js)

   How it works:
   - A canvas covers the carousel. Near each side of the screen, it paints
     small squares of the page's background color (Bayer dithering, like
     the sphere) over the projects: the closer to the edge, the more
     squares → the projects crumble away. Fully covered at the very edge.
     The background stays black, so the effect has no visible shape of its own.
   - A smooth "noise" (random but soft values, like clouds) makes the
     crumbling edge irregular, and slides slowly over time so it drifts.
   ============================================================ */
import { BAYER } from '../effects/dither.js';

/* ------------------------------------------------------------
   SETTINGS
   ------------------------------------------------------------ */
const CONFIG = {
    cellSize: 4,             // size of one square in CSS pixels (same as the sphere)
    width: 0.14,             // depth of the crumbling zone on each side (share of the screen width)
    mobileWidth: 0.1,        // same, on narrow screens
    narrowScreenWidth: 768,  // below this width (px), "mobileWidth" is used
    edgeFade: 28,            // fade at the top and bottom of the fog (px, matches the CSS)
    irregularity: 0.6,       // how much the noise bends the fog's edge (0 = straight edge)
    wispSize: 18,            // size of the fog's "wisps", in squares (bigger = larger blobs)
    driftSpeed: 1.2,         // drift speed, in squares per second
};

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ------------------------------------------------------------
   HELPERS
   ------------------------------------------------------------ */
/** "#3a3a3a" → [58, 58, 58] */
function hexToRgb(hex) {
    const value = parseInt(hex.replace('#', ''), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Same as GLSL smoothstep: 0 below edge0, 1 above edge1, smooth in between. */
function smoothstep(edge0, edge1, x) {
    const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
}

/**
 * Pseudo-random value (0 → 1) for a grid point: always the same for the same point.
 * @param {number} x - integer
 * @param {number} y - integer
 */
function randomAt(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth noise ("value noise"): random values on a grid, softly blended
 * between grid points. Gives soft, cloud-like variations (0 → 1).
 */
function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    // Position inside the grid cell, eased for softer transitions
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);

    const top = randomAt(ix, iy) + (randomAt(ix + 1, iy) - randomAt(ix, iy)) * u;
    const bottom = randomAt(ix, iy + 1) + (randomAt(ix + 1, iy + 1) - randomAt(ix, iy + 1)) * u;
    return top + (bottom - top) * v;
}

/** Two layers of noise (big wisps + smaller details) look more natural than one. */
function cloud(x, y) {
    return noise(x, y) * 0.65 + noise(x * 2.3 + 17, y * 2.3 + 5) * 0.35;
}

/* ------------------------------------------------------------
   PUBLIC
   ------------------------------------------------------------ */
/**
 * Starts the fog on the given canvas.
 * @param {HTMLCanvasElement} canvas
 */
export function initFog(canvas) {
    const context = canvas.getContext('2d');
    // Color of the covering squares = page background (read from the CSS variable --bg)
    const background = hexToRgb(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());

    // One pixel per square in a small canvas, enlarged without smoothing (like dither.js)
    const small = document.createElement('canvas');
    const smallContext = small.getContext('2d');
    let columns = 0;
    let rows = 0;
    let cellPx = 1;
    let pixels = null;

    function resize() {
        const ratio = window.devicePixelRatio;
        canvas.width = Math.round(canvas.clientWidth * ratio);
        canvas.height = Math.round(canvas.clientHeight * ratio);
        cellPx = Math.max(1, Math.round(CONFIG.cellSize * ratio));
        columns = Math.ceil(canvas.width / cellPx);
        rows = Math.ceil(canvas.height / cellPx);
        small.width = columns;
        small.height = rows;
        pixels = new ImageData(Math.max(1, columns), Math.max(1, rows));
    }

    /**
     * Draws the fog at a given moment.
     * @param {number} time - in milliseconds
     */
    function draw(time) {
        if (columns === 0 || rows === 0) return;

        const isNarrow = window.innerWidth < CONFIG.narrowScreenWidth;
        const depth = columns * (isNarrow ? CONFIG.mobileWidth : CONFIG.width); // in squares
        const fadeRows = (CONFIG.edgeFade * window.devicePixelRatio) / cellPx;
        const drift = (time / 1000) * CONFIG.driftSpeed; // how far the noise has slid (squares)
        const data = pixels.data;
        data.fill(0); // everything transparent

        for (let y = 0; y < rows; y++) {
            // 0 at the very top / bottom of the canvas → 1 once past the fade zone
            const fromTopOrBottom = Math.min(y, rows - 1 - y) / fadeRows;

            for (let x = 0; x < columns; x++) {
                const fromEdge = Math.min(x, columns - 1 - x); // distance to the nearest side (squares)
                if (fromEdge >= depth) continue;               // middle of the screen: no fog

                // 1 at the screen's edge → 0 at the fog's inner limit
                const closeness = 1 - fromEdge / depth;
                const cloudValue = cloud((x + drift) / CONFIG.wispSize, (y + drift * 0.3) / CONFIG.wispSize);
                const bend = (cloudValue - 0.5) * CONFIG.irregularity; // noise: pushes the edges in or out

                // Share of covered squares: grows towards the side (×1.4 so the very
                // edge is fully covered) and fades at the top and bottom.
                // Both limits are bent by the noise → irregular, cloud-like outline.
                const sideDensity = closeness * 1.4 + bend;
                const verticalDensity = smoothstep(0, 1, fromTopOrBottom + bend);
                const density = Math.min(1, Math.max(0, sideDensity)) * verticalDensity;

                const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
                if (density < threshold) continue;

                // Covered square: painted with the background color (hides the project)
                const i = (y * columns + x) * 4;
                data[i] = background[0];
                data[i + 1] = background[1];
                data[i + 2] = background[2];
                data[i + 3] = 255;
            }
        }

        smallContext.putImageData(pixels, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingEnabled = false;
        context.drawImage(small, 0, 0, columns * cellPx, rows * cellPx);
    }

    /* ---------- Animation: only while the carousel is on screen ---------- */
    let isVisible = false;
    let isRunning = false;

    function frame(time) {
        if (!isVisible) {
            isRunning = false;
            return;
        }
        draw(time);
        requestAnimationFrame(frame);
    }

    function start() {
        if (isRunning || prefersReducedMotion.matches) return;
        isRunning = true;
        requestAnimationFrame(frame);
    }

    // Pauses the work when the section is off screen (saves battery)
    new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) start();
    }).observe(canvas);

    // Size changes: recompute the grid and draw once (enough when motion is reduced)
    new ResizeObserver(() => {
        resize();
        draw(performance.now());
    }).observe(canvas);
}
