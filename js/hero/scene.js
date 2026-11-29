/* ============================================================
   3D SCENE — sphere rendered with Three.js on a fixed full-screen canvas,
   displayed as a grid of small dithered squares (see dither-pass.js)
   ============================================================ */
import * as THREE from 'three';
import { createDitherPass } from './dither-pass.js';
import { createContourTexture } from './contour-texture.js';

/* ------------------------------------------------------------
   SETTINGS — tweak the scene from here
   ------------------------------------------------------------ */
const CONFIG = {
    // Sphere
    sphereRadius: 1,            // size of the sphere (in 3D units)
    sphereSegments: 64,         // smoothness: more = rounder but heavier

    // Contour lines on the sphere (see contour-texture.js)
    contourLineCount: 5,        // number of lines
    contourLineWidth: 22,       // thickness (the texture is 2048×1024 px)
    contourWaviness: 45,        // how much the lines wave up and down (px)
    contourBaseColor: '#5a5a5a',// sphere between the lines: darker → more empty squares
    contourLineColor: '#ffffff',// lines: brighter → almost no empty squares

    // Camera
    cameraDistance: 4,          // further away = smaller sphere on screen
    cameraFov: 45,              // field of view in degrees (like a lens zoom)

    // Lights
    keyLightColor: 0xffffff,
    keyLightIntensity: 2.5,
    keyLightPosition: [2, 2, 3], // x (right), y (up), z (towards the viewer)
    ambientIntensity: 0.08,      // faint light everywhere, so the dark side isn't pure black

    // Dithering (grid of small squares)
    ditherCellSize: 4,           // size of one square, in CSS pixels
    ditherColor: 0xf5f5f5,       // color of a fully lit square (same as --fg in base.css)
    ditherMinDensity: 0.5,       // share of lit squares in dark areas (0.5 = checkerboard; lower → empty lines appear)
    ditherMaxDensity: 0.94,      // share of lit squares in bright areas (0.94 ≈ one hole per 4×4 tile; 1 = no grain)
    ditherShadowFade: 0.15,      // below this brightness, squares fade out (deep shadows → nothing)
};

/**
 * Creates the 3D scene and starts the render loop.
 * @param {HTMLCanvasElement} canvas - the <canvas> to draw into
 */
export function initScene(canvas) {
    // The renderer draws the scene into the canvas.
    // alpha: true → transparent background, so the page color shows through.
    // (No antialias here: the dither pass draws pixel-exact squares itself.)
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true });

    // The scene is the "world" that holds objects and lights
    const scene = new THREE.Scene();

    // The camera is the point of view. Aspect ratio is set in resize().
    const camera = new THREE.PerspectiveCamera(CONFIG.cameraFov, 1, 0.1, 100);
    camera.position.z = CONFIG.cameraDistance;

    // The sphere = a shape (geometry) + a surface look (material)
    const geometry = new THREE.SphereGeometry(
        CONFIG.sphereRadius,
        CONFIG.sphereSegments,
        CONFIG.sphereSegments
    );
    // MeshStandardMaterial reacts realistically to lights.
    // "map" = image wrapped around the sphere (here: the contour lines).
    const material = new THREE.MeshStandardMaterial({
        map: createContourTexture({
            lineCount: CONFIG.contourLineCount,
            lineWidth: CONFIG.contourLineWidth,
            waviness: CONFIG.contourWaviness,
            baseColor: CONFIG.contourBaseColor,
            lineColor: CONFIG.contourLineColor,
        }),
        roughness: 0.9, // matte, no shiny reflections
    });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);

    // Main light: parallel rays coming from one direction (like the sun).
    // This light will follow the mouse in a later step.
    const keyLight = new THREE.DirectionalLight(CONFIG.keyLightColor, CONFIG.keyLightIntensity);
    keyLight.position.set(...CONFIG.keyLightPosition);
    scene.add(keyLight);

    scene.add(new THREE.AmbientLight(0xffffff, CONFIG.ambientIntensity));

    // Dither step: converts each rendered frame into a grid of squares
    const ditherPass = createDitherPass(renderer, {
        cellSize: CONFIG.ditherCellSize,
        color: CONFIG.ditherColor,
        // Page background color, read from the --bg CSS variable (base.css)
        background: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
        minDensity: CONFIG.ditherMinDensity,
        maxDensity: CONFIG.ditherMaxDensity,
        shadowFade: CONFIG.ditherShadowFade,
    });

    // Match the canvas resolution, square grid and camera to the window size
    function resize() {
        // Full screen resolution (no cap): the dither pass needs 1 canvas pixel
        // = 1 physical screen pixel to keep squares sharp.
        renderer.setPixelRatio(window.devicePixelRatio);
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); // false: CSS controls the displayed size

        const { columns, rows } = ditherPass.resize();
        // Cells are square, so columns/rows is the true shape of the image:
        // using it keeps the sphere perfectly round.
        camera.aspect = columns / rows;
        camera.updateProjectionMatrix(); // required after changing camera settings
    }
    window.addEventListener('resize', resize);
    resize();

    // Render loop: redraws the scene on every screen refresh (~60 times/s).
    // Needed later for animations (mouse, scroll).
    renderer.setAnimationLoop(() => {
        ditherPass.render(scene, camera);
    });
}
