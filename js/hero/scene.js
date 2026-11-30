/* ============================================================
   3D SCENE — sphere rendered with Three.js on a fixed full-screen canvas,
   displayed as a grid of small dithered squares (see dither-pass.js)
   ============================================================ */
import * as THREE from 'three';
import { createDitherPass } from './dither-pass.js';
import { createPlanet } from './planet.js';
import { pointer } from './pointer.js';
import { getScrollProgress } from './scroll-progress.js';

/* ------------------------------------------------------------
   SETTINGS — tweak the scene from here
   ------------------------------------------------------------ */
const CONFIG = {
    // Planet (see planet.js)
    sphereRadius: 1.25,            // size of the planet (in 3D units)
    planetSegments: 192,        // smoothness of the relief: more = finer but heavier
    planetSeed: 7,              // picks the continents: try other whole numbers!
    reliefHeight: 0.12,         // height of the highest land (share of the radius)
    terraceStrength: 0.85,      // 0 = smooth slopes, 1 = sharp steps at each contour line (layered model)
    hillshade: 0.1,             // relief shading drawn on the map (light side / dark side of slopes), 0 = none
    continentSize: 0.9,         // bigger = fewer, larger continents
    seaLevel: 0.5,              // share of the surface under water (0 → 1)
    landRise: 4,                // how fast land rises inland (higher = steeper, more lines)
    coastHeight: 0.25,          // cliff between oceans and continents (0 = land starts at sea level)
    hilliness: 0.6,             // 0 = flat plateaus, 1 = very hilly land
    contourCount: 5,            // contour lines from the coast to the highest point
    contourWidth: 3,            // thickness of the lines (pixels of the 1024×512 texture)
    // Colors by altitude (darker → more empty squares, lighter → fewer)
    oceanColor: '#2a2a2a',      // oceans: dark, so the continents stand out
    lowLandColor: '#4a4a4a',    // land at the coast...
    highLandColor: '#a8a8a8',   // ...getting lighter up to the peaks
    contourColor: '#e8e8e8',    // lines: bright → almost no empty squares

    // Camera
    cameraDistance: 4,          // further away = smaller sphere on screen
    cameraFov: 45,              // field of view in degrees (like a lens zoom)

    // Lights
    keyLightColor: 0xffffff,
    keyLightIntensity: 2.5,
    keyLightPosition: [3, 2, 1.5], // x (right), y (up), z (towards the viewer): from the side → relief casts shading
    ambientIntensity: 0.06,      // faint light everywhere, so the dark side isn't pure black

    // Mouse (desktop only)
    mouseLightRange: 4,          // how far the light moves with the cursor (3D units)
    mouseTiltMax: 12,            // max tilt of the sphere towards the cursor (degrees)
    mouseSmoothing: 0.06,        // how fast light & tilt catch up with the cursor (0 → 1, lower = smoother)

    // Scroll choreography (timing is set in scroll-progress.js)
    scrollSpin: 180,             // degrees the sphere spins on itself while sliding right (180 = half a turn)
    scrollEndX: 1,               // final position: 0 = center, 1 = center on the right edge (half visible)
    narrowScreenWidth: 768,      // below this width (px), "mobile" settings apply
    narrowEndScale: 0.55,        // on mobile, sphere size once on the right (1 = unchanged)
    maxScreenShare: 0.8,         // the sphere never takes more than this share of the screen width
    // Smoothing: the sphere follows the scroll with a spring (delay + a little inertia).
    // With 0.014 / 0.84 it reaches 90% of its target in ~0.4s and overshoots by ~2%.
    scrollStiffness: 0.014,      // how fast it catches up with the scroll (lower = more delay)
    scrollDamping: 0.84,         // closer to 1 = more inertia / overshoot, lower = calmer

    // Dithering (grid of small squares)
    ditherCellSize: 4,           // size of one square, in CSS pixels
    ditherColor: 0xf5f5f5,       // color of a fully lit square (same as --fg in base.css)
    ditherMinDensity: 0.5,       // share of lit squares in dark areas (0.5 = checkerboard; lower → empty lines appear)
    ditherMaxDensity: 0.94,      // share of lit squares in bright areas (0.94 ≈ one hole per 4×4 tile; 1 = no grain)
    ditherShadowFade: 0.15,      // below this brightness, squares fade out (deep shadows → nothing)

    // "Clearing" behind the hero text (name + subtitle): the sphere's squares
    // disappear there so the text stays readable
    clearingPadding: 16,         // extra space around the text (px)
    clearingFeather: 56,         // width of the soft, grainy edge (px)
    clearingRadius: 32,          // rounded corners (px)
    clearingHide: 1,             // share of squares removed behind the text (1 = all)
    clearingDim: 0.5,            // how much the remaining squares darken (1 = black)
    // On mobile the text covers most of the sphere: darken it instead of emptying it
    narrowClearingHide: 0,
    narrowClearingDim: 0.75,
};

/**
 * Creates the 3D scene and starts the render loop.
 * @param {HTMLCanvasElement} canvas - the <canvas> to draw into
 * @param {Object} [options]
 * @param {HTMLElement} [options.clearingElement] - element whose zone is kept clear of squares (hero text)
 */
export function initScene(canvas, { clearingElement } = {}) {
    // The renderer draws the scene into the canvas.
    // alpha: true → transparent background, so the page color shows through.
    // (No antialias here: the dither pass draws pixel-exact squares itself.)
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true });

    // The scene is the "world" that holds objects and lights
    const scene = new THREE.Scene();

    // The camera is the point of view. Aspect ratio is set in resize().
    const camera = new THREE.PerspectiveCamera(CONFIG.cameraFov, 1, 0.1, 100);
    camera.position.z = CONFIG.cameraDistance;

    // The planet = a shape with relief (geometry) + a "world map" with
    // contour lines (texture), both built from the same altitudes (planet.js)
    const { geometry, texture } = createPlanet({
        radius: CONFIG.sphereRadius,
        segments: CONFIG.planetSegments,
        seed: CONFIG.planetSeed,
        reliefHeight: CONFIG.reliefHeight,
        terraceStrength: CONFIG.terraceStrength,
        hillshade: CONFIG.hillshade,
        continentSize: CONFIG.continentSize,
        seaLevel: CONFIG.seaLevel,
        landRise: CONFIG.landRise,
        coastHeight: CONFIG.coastHeight,
        hilliness: CONFIG.hilliness,
        contourCount: CONFIG.contourCount,
        contourWidth: CONFIG.contourWidth,
        oceanColor: CONFIG.oceanColor,
        lowLandColor: CONFIG.lowLandColor,
        highLandColor: CONFIG.highLandColor,
        lineColor: CONFIG.contourColor,
    });
    // MeshStandardMaterial reacts realistically to lights (the relief casts soft shading).
    // "map" = image wrapped around the sphere (here: oceans, land and contour lines).
    const material = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.9, // matte, no shiny reflections
    });
    const sphere = new THREE.Mesh(geometry, material);

    // The sphere sits inside a "group" (an invisible container):
    // - the group tilts towards the mouse
    // - the sphere itself will spin on scroll (next step)
    // Keeping the two movements on separate objects stops them from interfering.
    const sphereGroup = new THREE.Group();
    sphereGroup.add(sphere);
    scene.add(sphereGroup);

    // Main light: parallel rays coming from one direction (like the sun).
    // It follows the mouse (see updateMouseEffects below).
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

    /* ---------- Scroll: slide right, spin, then dissolve ---------- */

    // Smoothed progress actually used to place the sphere: it chases the
    // real scroll progress with a spring, instead of copying it directly.
    // (Only "travel" is smoothed: "dissolve" follows the scroll exactly, so a
    // fast scroll can never leave the sphere visible over the Projects.)
    const smooth = {
        travel: 0, travelSpeed: 0,
        isStarted: false,
    };

    /**
     * Moves one smoothed value towards its target with a damped spring
     * (same physics as the dots of the hero: pull + speed loss).
     * @param {string} key - name of the value in `smooth` (e.g. 'travel')
     * @param {number} target - real progress from the scroll
     * @param {number} step - frame duration, in 60fps frames
     */
    function springTowards(key, target, step) {
        const speedKey = key + 'Speed';
        smooth[speedKey] += (target - smooth[key]) * CONFIG.scrollStiffness * step;
        smooth[speedKey] *= Math.pow(CONFIG.scrollDamping, step);
        smooth[key] += smooth[speedKey] * step;

        // A spring gets closer and closer to its target but never lands on it
        // exactly (e.g. 0.0000008 instead of 0). Once it's very close and almost
        // still, snap it to the target so "0" really means 0.
        if (Math.abs(target - smooth[key]) < 0.0005 && Math.abs(smooth[speedKey]) < 0.0005) {
            smooth[key] = target;
            smooth[speedKey] = 0;
        }
    }

    /**
     * Places, spins and dissolves the sphere according to the scroll position.
     * @param {number} step - frame duration, in 60fps frames
     * @returns {number} dissolve amount (1 = sphere fully gone)
     */
    function updateScrollEffects(step) {
        const target = getScrollProgress();

        if (!smooth.isStarted) {
            // First frame (e.g. page reloaded halfway down): start in place, no animation
            smooth.travel = target.travel;
            smooth.isStarted = true;
        } else {
            springTowards('travel', target.travel, step);
        }

        // travel may overshoot a tiny bit (inertia); dissolve comes straight from the scroll
        const travel = smooth.travel;
        const dissolve = target.dissolve;

        // How much of the 3D world is visible at the sphere's depth (z = 0).
        // tan(half field of view) × distance = half the visible height.
        const visibleHalfHeight = CONFIG.cameraDistance * Math.tan(THREE.MathUtils.degToRad(CONFIG.cameraFov / 2));
        const visibleHalfWidth = visibleHalfHeight * camera.aspect;

        // Size: shrink on narrow screens so the sphere fits, and shrink more
        // on mobile as it slides right (so it covers less of the text)
        const fitScale = Math.min(1, (CONFIG.maxScreenShare * visibleHalfWidth) / CONFIG.sphereRadius);
        const isNarrow = canvas.clientWidth < CONFIG.narrowScreenWidth;
        const endScale = isNarrow ? CONFIG.narrowEndScale : 1;
        sphereGroup.scale.setScalar(fitScale * THREE.MathUtils.lerp(1, endScale, travel));

        // Slide right: from the center (x = 0) to the right edge of the screen
        sphereGroup.position.x = travel * CONFIG.scrollEndX * visibleHalfWidth;

        // Spin on itself around the vertical axis
        sphere.rotation.y = THREE.MathUtils.degToRad(CONFIG.scrollSpin) * travel;

        ditherPass.setDissolve(dissolve);
        return dissolve;
    }

    /* ---------- Mouse: light follows the cursor, sphere tilts towards it ---------- */
    const restLightPosition = new THREE.Vector3(...CONFIG.keyLightPosition);
    const targetLightPosition = new THREE.Vector3();
    const sphereOnScreen = new THREE.Vector3();
    const maxTilt = THREE.MathUtils.degToRad(CONFIG.mouseTiltMax);

    /**
     * Moves the light and tilts the sphere a little closer to where the
     * mouse is. Called every frame.
     * @param {number} step - frame duration, in 60fps frames
     */
    function updateMouseEffects(step) {
        let targetTiltX = 0; // rest position when there's no mouse
        let targetTiltY = 0;
        targetLightPosition.copy(restLightPosition);

        if (pointer.isActive) {
            // Cursor in "normalized" screen coordinates: -1 (left / bottom) → 1 (right / top)
            const mouseX = (pointer.clientX / canvas.clientWidth) * 2 - 1;
            const mouseY = -(pointer.clientY / canvas.clientHeight) * 2 + 1;

            // Sphere center in the same coordinates (project = 3D position → screen position).
            // Measuring from the sphere keeps the effect right when it moves on scroll.
            sphereOnScreen.setFromMatrixPosition(sphereGroup.matrixWorld).project(camera);
            const dx = THREE.MathUtils.clamp(mouseX - sphereOnScreen.x, -1, 1);
            const dy = THREE.MathUtils.clamp(mouseY - sphereOnScreen.y, -1, 1);

            // Light comes from the cursor's direction (stays in front of the sphere)
            targetLightPosition.set(dx * CONFIG.mouseLightRange, dy * CONFIG.mouseLightRange, restLightPosition.z);

            // The sphere's front turns towards the cursor
            targetTiltY = dx * maxTilt;   // left / right = turn around the vertical axis
            targetTiltX = -dy * maxTilt;  // up / down = turn around the horizontal axis
        }

        // Smooth follow: each frame, cover a share of the remaining distance.
        // Math.pow(...) keeps the same speed whatever the screen's refresh rate.
        const follow = 1 - Math.pow(1 - CONFIG.mouseSmoothing, step);
        keyLight.position.lerp(targetLightPosition, follow); // lerp = move part of the way
        sphereGroup.rotation.x += (targetTiltX - sphereGroup.rotation.x) * follow;
        sphereGroup.rotation.y += (targetTiltY - sphereGroup.rotation.y) * follow;
    }

    // Render loop: redraws the scene on every screen refresh (~60 times/s)
    let lastTime = performance.now();
    let isCleared = false; // true once the canvas has been emptied after the sphere dissolved

    renderer.setAnimationLoop((now) => {
        // step = this frame's duration counted in 60fps frames (1 at 60fps, 0.5 at 120fps)
        const step = Math.min((now - lastTime) / (1000 / 60), 3);
        lastTime = now;

        const dissolve = updateScrollEffects(step);

        // Sphere fully dissolved (we're further down the page): empty the canvas
        // once, then skip all the 3D work until we scroll back up.
        if (dissolve >= 0.999) {
            if (!isCleared) {
                renderer.setRenderTarget(null);
                renderer.clear();
                isCleared = true;
            }
            return;
        }
        isCleared = false;

        updateMouseEffects(step);
        // The clearing follows the text (it scrolls up with the page)
        if (clearingElement) {
            const isNarrow = window.innerWidth < CONFIG.narrowScreenWidth;
            ditherPass.setClearing(clearingElement.getBoundingClientRect(), {
                padding: CONFIG.clearingPadding,
                feather: CONFIG.clearingFeather,
                radius: CONFIG.clearingRadius,
                hide: isNarrow ? CONFIG.narrowClearingHide : CONFIG.clearingHide,
                dim: isNarrow ? CONFIG.narrowClearingDim : CONFIG.clearingDim,
            });
        }
        ditherPass.render(scene, camera);
    });
}
