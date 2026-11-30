/* ============================================================
   PROJECT VISUAL — the dithered picture inside each project square
   (used by js/sections/projects.js)

   - With an image (projects.json "image": "assets/images/x.png"):
     the image is converted on the fly into dithered squares.
   - Without an image ("image": null): a topographic map (contour lines
     around a few "hills") is generated. Its shape comes from the
     project's id, so each project gets its own map, always the same.
   ============================================================ */
import { drawDithered } from '../effects/dither.js';

/* ------------------------------------------------------------
   SETTINGS
   ------------------------------------------------------------ */
const CONFIG = {
    cellSize: 4,           // size of one square in CSS pixels (the sphere uses 4 too)
    // Generated maps
    hillCount: 4,          // number of "hills" in a generated map
    contourCount: 9,       // number of contour lines from the lowest to the highest point
    contourWidth: 0.9,     // thickness of a contour line, in squares
    groundBrightness: [0.18, 0.42], // ground brightness: [lowest point, highest point]
};

/* ------------------------------------------------------------
   IMAGE → BRIGHTNESS GRID
   ------------------------------------------------------------ */
/**
 * Loads an image (resolves with null if it can't be loaded).
 * @param {string} src
 * @returns {Promise<HTMLImageElement|null>}
 */
function loadImage(src) {
    return new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
    });
}

/**
 * Shrinks the image to one pixel per square (cropped to a square, centered,
 * like CSS "object-fit: cover") and reads the brightness of each pixel.
 * @param {HTMLImageElement} image
 * @param {number} size - number of squares per side
 * @returns {Float32Array} size × size brightness values (0 → 1)
 */
function imageBrightness(image, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    // Biggest centered square of the image
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const sourceX = (image.naturalWidth - side) / 2;
    const sourceY = (image.naturalHeight - side) / 2;
    context.drawImage(image, sourceX, sourceY, side, side, 0, 0, size, size);

    const { data } = context.getImageData(0, 0, size, size);
    const brightness = new Float32Array(size * size);
    let darkest = 1;
    let brightest = 0;
    for (let i = 0; i < brightness.length; i++) {
        // Perceived brightness: the eye sees green brighter than red, and red brighter than blue
        const value = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255;
        brightness[i] = value;
        darkest = Math.min(darkest, value);
        brightest = Math.max(brightest, value);
    }

    // Auto contrast: stretch the values so the darkest becomes 0 and the
    // brightest 1 (a dull screenshot still gets a nice range of grays)
    const range = Math.max(0.01, brightest - darkest);
    for (let i = 0; i < brightness.length; i++) {
        brightness[i] = (brightness[i] - darkest) / range;
    }
    return brightness;
}

/* ------------------------------------------------------------
   GENERATED TOPOGRAPHIC MAP
   ------------------------------------------------------------ */
/**
 * Turns a text into a number (always the same number for the same text).
 * @param {string} text
 * @returns {number}
 */
function hashText(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
        hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    }
    return hash >>> 0;
}

/**
 * Random number generator that always gives the same sequence for the same
 * seed (Math.random() would give a different map at each visit).
 * @param {number} seed
 * @returns {() => number} function returning numbers between 0 and 1
 */
function seededRandom(seed) {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Builds a topographic map: ground getting brighter with altitude,
 * crossed by bright contour lines.
 * @param {string} seedText - the project's id
 * @param {number} size - number of squares per side
 * @returns {Float32Array} size × size brightness values (0 → 1)
 */
function topographicBrightness(seedText, size) {
    const random = seededRandom(hashText(seedText));

    // A few round "hills", placed and sized randomly (positions in 0 → 1)
    const hills = Array.from({ length: CONFIG.hillCount }, () => ({
        x: random(),
        y: random(),
        radius: 0.15 + random() * 0.3,
        height: 0.4 + random() * 0.6,
    }));
    // A gentle wave so the contours aren't perfect circles
    const waveAngle = random() * Math.PI * 2;
    const wavePhase = random() * Math.PI * 2;

    // Altitude at a point (x, y between 0 and 1)
    function altitude(x, y) {
        let total = 0;
        for (const hill of hills) {
            const distanceSquared = (x - hill.x) ** 2 + (y - hill.y) ** 2;
            total += hill.height * Math.exp(-distanceSquared / (hill.radius * hill.radius));
        }
        const along = x * Math.cos(waveAngle) + y * Math.sin(waveAngle);
        return total + 0.08 * Math.sin(along * 9 + wavePhase);
    }

    // 1. Altitude of every square, and the lowest / highest values
    const heights = new Float32Array(size * size);
    let lowest = Infinity;
    let highest = -Infinity;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const value = altitude(x / size, y / size);
            heights[y * size + x] = value;
            lowest = Math.min(lowest, value);
            highest = Math.max(highest, value);
        }
    }

    // 2. Brightness: ground + contour lines
    const brightness = new Float32Array(size * size);
    const [groundLow, groundHigh] = CONFIG.groundBrightness;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = y * size + x;
            const level = ((heights[i] - lowest) / (highest - lowest)) * CONFIG.contourCount; // 0 → contourCount

            // Distance to the nearest contour line, in "levels"...
            const fromLine = Math.abs(level - Math.round(level));
            // ...converted into squares, using how fast the altitude changes here
            // (steep slope = lines close together). Keeps every line equally thick.
            const right = heights[y * size + Math.min(size - 1, x + 1)];
            const below = heights[Math.min(size - 1, y + 1) * size + x];
            const slope = Math.hypot(right - heights[i], below - heights[i]) / (highest - lowest) * CONFIG.contourCount;
            const distanceInSquares = fromLine / Math.max(slope, 0.0001);

            const isLine = distanceInSquares < CONFIG.contourWidth && Math.round(level) > 0;
            const ground = groundLow + (groundHigh - groundLow) * (level / CONFIG.contourCount);
            brightness[i] = isLine ? 1 : ground;
        }
    }
    return brightness;
}

/* ------------------------------------------------------------
   PUBLIC
   ------------------------------------------------------------ */
/**
 * Draws the project's dithered visual in the canvas, and redraws it
 * when the canvas changes size (window resized).
 * @param {HTMLCanvasElement} canvas
 * @param {Object} project - one entry of projects.json
 */
export async function renderProjectVisual(canvas, project) {
    const image = project.image ? await loadImage(project.image) : null;

    function draw() {
        // Square canvas: as many squares as fit in its displayed width.
        // cellPx = size of a square in real screen pixels (high-density screens have more).
        // The canvas gets exactly as many pixels as the screen shows (sharp squares).
        const pixels = Math.round(canvas.clientWidth * window.devicePixelRatio);
        if (pixels === 0) return;
        canvas.width = pixels;
        canvas.height = pixels;
        const cellPx = Math.max(1, Math.round(CONFIG.cellSize * window.devicePixelRatio));
        const size = Math.ceil(pixels / cellPx);

        // Image that failed to load → generated map, like a project without image
        const brightness = image
            ? imageBrightness(image, size)
            : topographicBrightness(project.id ?? project.title ?? '', size);
        drawDithered(canvas, brightness, size, size, { cellPx });
    }

    // Redraw when the displayed size changes (once per frame at most)
    let lastWidth = 0;
    new ResizeObserver(() => {
        if (canvas.clientWidth === lastWidth) return;
        lastWidth = canvas.clientWidth;
        requestAnimationFrame(draw);
    }).observe(canvas);
}
