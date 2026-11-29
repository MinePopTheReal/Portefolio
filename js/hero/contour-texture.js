/* ============================================================
   CONTOUR TEXTURE — wavy "topographic" lines wrapped around the sphere
   The lines are drawn on a flat 2D image (like a world map), which
   Three.js then wraps around the sphere (like a map on a globe):
   - left → right of the image  = once around the sphere
   - top → bottom of the image  = north pole → south pole
   ============================================================ */
import * as THREE from 'three';

// Image size: 2:1 ratio, like a world map
const WIDTH = 2048;
const HEIGHT = 1024;

/**
 * Vertical position of a contour line at a given horizontal position.
 * Adds two sine waves so the line looks irregular, like terrain.
 * The wave counts are whole numbers so the line joins up seamlessly
 * where the image's left and right edges meet behind the sphere.
 *
 * @param {number} x - horizontal position in the image (0 → WIDTH)
 * @param {number} baseY - average height of the line
 * @param {number} amplitude - how far the line wanders up and down (px)
 * @param {number} seed - shifts the waves so each line is different
 * @returns {number} y position
 */
function lineY(x, baseY, amplitude, seed) {
    const turn = (x / WIDTH) * Math.PI * 2; // 0 → one full turn around the sphere
    return baseY
        + amplitude * Math.sin(turn * 2 + seed)               // 2 big waves per turn
        + amplitude * 0.5 * Math.sin(turn * 5 + seed * 2.3);  // 5 smaller ripples
}

/**
 * Creates the texture with the contour lines.
 * @param {Object} options
 * @param {number} options.lineCount - number of lines
 * @param {number} options.lineWidth - line thickness, in image pixels
 * @param {number} options.waviness - wave amplitude, in image pixels
 * @param {string} options.baseColor - sphere color between the lines (CSS color)
 * @param {string} options.lineColor - line color (CSS color)
 * @returns {THREE.CanvasTexture}
 */
export function createContourTexture({ lineCount, lineWidth, waviness, baseColor, lineColor }) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');

    // Sphere surface color
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';

    // Spread the lines evenly between 20% and 80% of the height
    // (lines too close to the poles get squeezed into tiny circles)
    for (let i = 0; i < lineCount; i++) {
        const baseY = HEIGHT * (0.2 + 0.6 * (i + 0.5) / lineCount);
        const seed = i * 1.7;

        ctx.beginPath();
        for (let x = 0; x <= WIDTH; x += 8) {
            const y = lineY(x, baseY, waviness, seed);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; // the colors above are normal screen colors
    return texture;
}
