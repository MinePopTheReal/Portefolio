/* ============================================================
   DITHER PASS — turns a rendered 3D scene into a grid of small squares
   ("ordered dithering", or "tramage" in French)

   How it works:
   1. The 3D scene is rendered into a hidden, low-resolution image
      (1 pixel = 1 square of the grid).
   2. A shader (small program running on the graphics card) draws the
      screen square by square:
      - the scene's brightness gives the square its shade of gray;
      - the brightness also sets a "density" = share of lit squares
        (dark areas → checkerboard, bright areas → only a few holes);
      - the "Bayer matrix" (a 4×4 table of thresholds repeated across the
        screen) decides WHICH squares are lit, so holes are spread evenly
        in a staggered (checkerboard / quincunx) pattern.

   Densities and the patterns they give with a 4×4 Bayer matrix:
     15/16 lit → one isolated hole per 4×4 tile (light grain)
     12/16 lit → holes on a grid, every other square
      8/16 lit → perfect checkerboard
      4/16 lit → only every other row AND column → visible empty lines
   That's why density never goes below the checkerboard, except in deep
   shadows where it fades to nothing.
   ============================================================ */
import * as THREE from 'three';

/* ------------------------------------------------------------
   SHADERS (written in GLSL, the graphics card's language)
   ------------------------------------------------------------ */

// Vertex shader: stretches a rectangle over the whole screen.
const vertexShader = /* glsl */ `
    void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }
`;

// Fragment shader: runs for every screen pixel and decides its color.
const fragmentShader = /* glsl */ `
    uniform sampler2D uScene;      // hidden image of the 3D scene (1 pixel per square)
    uniform float uCellPx;         // size of one square, in physical screen pixels
    uniform vec3 uColor;           // color of a fully lit square
    uniform vec3 uBackground;      // page background color (paints empty squares ON the object)
    uniform float uMinDensity;     // share of lit squares in dark areas (0.5 = checkerboard)
    uniform float uMaxDensity;     // share of lit squares in the brightest areas
    uniform float uShadowFade;     // below this brightness, squares fade out to nothing
    uniform float uDissolve;       // 0 = normal, 1 = fully dissolved (nothing left)

    // 4×4 Bayer matrix: thresholds 0 → 15, arranged so that successive
    // values are as far apart as possible (= evenly spread holes).
    const float BAYER[16] = float[16](
         0.0,  8.0,  2.0, 10.0,
        12.0,  4.0, 14.0,  6.0,
         3.0, 11.0,  1.0,  9.0,
        15.0,  7.0, 13.0,  5.0
    );

    void main() {
        // gl_FragCoord = position of this pixel on screen, in physical pixels
        // (0,0 = bottom-left corner). Which square is it in?
        ivec2 cell = ivec2(floor(gl_FragCoord.xy / uCellPx));

        // Brightness of the 3D scene for this square.
        // texelFetch = read one exact pixel of an image (no blending with neighbors)
        vec4 scenePixel = texelFetch(uScene, cell, 0);
        float brightness = dot(scenePixel.rgb, vec3(0.299, 0.587, 0.114)); // perceived luminance
        brightness = pow(brightness, 1.0 / 2.2); // linear → perceived (gamma) so mid-tones aren't too dark

        // Share of lit squares for this brightness:
        // from uMinDensity (dark) to uMaxDensity (bright)...
        float density = mix(uMinDensity, uMaxDensity, brightness);
        // ...except in deep shadows, where it fades to 0 (smoothstep = smooth 0 → 1 ramp)
        density *= smoothstep(0.0, uShadowFade, brightness);
        // Dissolve (on scroll): lowering the density removes squares one by one,
        // in the Bayer order, so the object melts into the grain
        density *= 1.0 - uDissolve;

        // Threshold for this square, from its position in the repeating 4×4 tile
        ivec2 tile = cell % 4;
        float threshold = (BAYER[tile.y * 4 + tile.x] + 0.5) / 16.0; // → between 0 and 1

        // Lit (1) if its threshold is below the density, empty (0) otherwise
        float lit = step(threshold, density);

        // Is there an object (the sphere) in this square? The hidden image's
        // alpha is 1 where something was drawn, 0 where it's empty.
        // While dissolving, empty squares become transparent too.
        // (Dissolve below 0.001 counts as "not dissolving": a value that is
        // almost 0 must not make the sphere see-through.)
        float onObject = step(0.5, scenePixel.a) * step(uDissolve, 0.001);

        if (lit > 0.5) {
            // Lit square: the scene's shade of gray
            gl_FragColor = vec4(uColor * brightness, 1.0);
        } else {
            // Empty square: painted with the page background ON the object (so it
            // hides what's behind, like the hero's dot grid), transparent elsewhere
            gl_FragColor = vec4(uBackground, onObject);
        }
    }
`;

/**
 * Creates the dithering step.
 * @param {THREE.WebGLRenderer} renderer
 * @param {Object} options
 * @param {number} options.cellSize - size of one square, in CSS pixels
 * @param {number} options.color - color of a fully lit square (e.g. 0xf5f5f5)
 * @param {string} options.background - page background color (e.g. '#0a0a0a')
 * @param {number} options.minDensity - share of lit squares in dark areas (0 → 1)
 * @param {number} options.maxDensity - share of lit squares in bright areas (0 → 1)
 * @param {number} options.shadowFade - brightness below which squares fade out (0 → 1)
 * @returns {{ resize: Function, render: Function, setDissolve: Function }}
 */
export function createDitherPass(renderer, { cellSize, color, background, minDensity, maxDensity, shadowFade }) {
    // Hidden image the 3D scene is rendered into. Its size = number of squares.
    // samples: 4 → anti-aliasing, so the sphere's edge doesn't flicker.
    const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });

    const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true, // empty squares let the page background show through
        uniforms: {
            uScene: { value: sceneTarget.texture },
            uCellPx: { value: 1 },
            // LinearSRGBColorSpace: use the colors exactly as written. Otherwise
            // Three.js converts them for its lighting math, and since this shader
            // writes them straight to the screen they would come out darker.
            uColor: { value: new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace) },
            uBackground: { value: new THREE.Color().setStyle(background, THREE.LinearSRGBColorSpace) },
            uMinDensity: { value: minDensity },
            uMaxDensity: { value: maxDensity },
            uShadowFade: { value: shadowFade },
            uDissolve: { value: 0 },
        },
    });

    // A rectangle covering the whole screen, seen by a flat (orthographic) camera
    const screenScene = new THREE.Scene();
    screenScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
    const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const bufferSize = new THREE.Vector2(); // reused to avoid creating objects on every resize

    /**
     * Recomputes the grid after a size change. Call it after renderer.setSize().
     * @returns {{ columns: number, rows: number }} grid size, to set the camera's aspect ratio
     */
    function resize() {
        // Square size in physical pixels (e.g. 4 CSS px × 2 on a high-density screen = 8).
        // Rounded so every square covers a whole number of pixels → perfectly sharp.
        const cellPx = Math.max(1, Math.round(cellSize * renderer.getPixelRatio()));
        material.uniforms.uCellPx.value = cellPx;

        // Enough squares to cover the screen (the last row/column may be cut)
        renderer.getDrawingBufferSize(bufferSize);
        const columns = Math.ceil(bufferSize.x / cellPx);
        const rows = Math.ceil(bufferSize.y / cellPx);
        sceneTarget.setSize(columns, rows);

        return { columns, rows };
    }

    /**
     * Renders the 3D scene as dithered squares on screen.
     * @param {THREE.Scene} scene
     * @param {THREE.Camera} camera
     */
    function render(scene, camera) {
        // 1. 3D scene → hidden low-res image
        renderer.setRenderTarget(sceneTarget);
        renderer.render(scene, camera);
        // 2. Hidden image → squares on screen
        renderer.setRenderTarget(null);
        renderer.render(screenScene, screenCamera);
    }

    /**
     * Sets how dissolved the object is.
     * @param {number} amount - 0 = normal, 1 = fully gone
     */
    function setDissolve(amount) {
        material.uniforms.uDissolve.value = amount;
    }

    return { resize, render, setDissolve };
}
