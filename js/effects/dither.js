/* ============================================================
   DITHER — draws a grid of brightness values (0 → 1) on a 2D canvas
   as ordered "Bayer" dithering: small squares, gray shades pierced
   by black squares. Same look as the 3D sphere (js/hero/dither-pass.js
   does the same thing on the GPU for the 3D scene).

   Usage:
     import { drawDithered } from '../effects/dither.js';
     drawDithered(canvas, brightness, columns, rows, { cellPx: 8 });
   ============================================================ */

// 4×4 Bayer matrix: the order in which the squares of a 4×4 tile light up.
// Spreading them this way gives the regular "checkerboard" grain.
// Exported: the projects fog uses it too.
export const BAYER = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
];

/**
 * Same transition as GLSL smoothstep: 0 below edge0, 1 above edge1, smooth in between.
 */
function smoothstep(edge0, edge1, x) {
    const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
}

/**
 * Draws the dithered picture on the canvas (the canvas must already have its size).
 * @param {HTMLCanvasElement} canvas
 * @param {Float32Array} brightness - columns × rows values from 0 (black) to 1 (white), row by row
 * @param {number} columns
 * @param {number} rows
 * @param {Object} options
 * @param {number} options.cellPx - size of one square in canvas pixels
 * @param {number[]} [options.color=[245,245,245]] - color of a fully lit square (RGB)
 * @param {number} [options.minDensity=0.5] - share of lit squares in the darkest areas (0.5 = checkerboard)
 * @param {number} [options.maxDensity=0.94] - share of lit squares in the brightest areas
 * @param {number} [options.shadowFade=0.15] - below this brightness, areas fade out to empty
 */
export function drawDithered(canvas, brightness, columns, rows, {
    cellPx,
    color = [245, 245, 245],
    minDensity = 0.5,
    maxDensity = 0.94,
    shadowFade = 0.15,
}) {
    // 1. Compute ONE pixel per square in a small image...
    const pixels = new ImageData(columns, rows);
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
            const i = y * columns + x;
            const value = brightness[i];

            // Share of lit squares for this brightness (same formula as the sphere)
            const density = (minDensity + (maxDensity - minDensity) * value) * smoothstep(0, shadowFade, value);
            const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
            if (density < threshold) continue; // unlit: stays transparent

            // Lit square: the brighter the area, the brighter the square
            pixels.data[i * 4] = color[0] * value;
            pixels.data[i * 4 + 1] = color[1] * value;
            pixels.data[i * 4 + 2] = color[2] * value;
            pixels.data[i * 4 + 3] = 255;
        }
    }
    const small = document.createElement('canvas');
    small.width = columns;
    small.height = rows;
    small.getContext('2d').putImageData(pixels, 0, 0);

    // 2. ...then enlarge it without smoothing: each pixel becomes a sharp square.
    // (The canvas keeps its own size; the last row/column may be cut at the edge.)
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, columns * cellPx, rows * cellPx);
}
