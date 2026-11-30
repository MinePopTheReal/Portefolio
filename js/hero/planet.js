/* ============================================================
   PLANET — sphere with soft continents and real contour lines
   (used by scene.js)

   One "altitude" function gives a height for every point of the sphere:
   - oceans are flat (altitude 0), continents stand on a small coastal
     cliff, then rise gently inland;
   - the sphere's surface is pushed outwards by that altitude (relief), in
     "terraces": a small cliff at each contour level, like a model made of
     stacked layers, so the height reads clearly once dithered;
   - the texture draws contour lines at regular altitudes, like a
     topographic map: they follow the relief exactly, since both come
     from the same function. It is also colored by altitude and shaded
     (hillshade) so the height stays readable through the dithering.

   The altitude comes from "noise": random but smooth values (like
   clouds), computed in 3D on the sphere so there is no seam or pole
   distortion. The seed picks one planet among millions: change it in
   scene.js's CONFIG to get other continents.
   ============================================================ */
import * as THREE from 'three';

// Texture size: 2:1 ratio, like a world map (left → right = once around)
const TEXTURE_WIDTH = 1024;
const TEXTURE_HEIGHT = 512;

/* ------------------------------------------------------------
   NOISE (3D "value noise")
   ------------------------------------------------------------ */
/**
 * Pseudo-random value (0 → 1) for a point of an integer 3D grid,
 * always the same for the same point and seed.
 */
function randomAt(x, y, z, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 144665);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 0 → 1 curve, used to blend between grid points without visible edges */
function fade(t) {
    return t * t * (3 - 2 * t);
}

/**
 * Smooth noise in 3D: random values at the corners of a 3D grid,
 * softly blended inside each grid cube. Returns 0 → 1.
 */
function noise3(x, y, z, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const u = fade(x - ix), v = fade(y - iy), w = fade(z - iz);
    const corner = (dx, dy, dz) => randomAt(ix + dx, iy + dy, iz + dz, seed);
    const lerp = (a, b, t) => a + (b - a) * t;

    // Blend the 8 corners of the cube: along x, then y, then z
    const bottom = lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), u), lerp(corner(0, 1, 0), corner(1, 1, 0), u), v);
    const top = lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), u), lerp(corner(0, 1, 1), corner(1, 1, 1), u), v);
    return lerp(bottom, top, w);
}

/**
 * Several layers of noise added together ("octaves"): big shapes +
 * smaller and smaller details. Returns roughly 0 → 1.
 */
function layeredNoise(x, y, z, seed, octaves) {
    let total = 0;
    let amplitude = 0.5;
    let frequency = 1;
    let sum = 0;
    for (let i = 0; i < octaves; i++) {
        total += noise3(x * frequency, y * frequency, z * frequency, seed + i * 17) * amplitude;
        sum += amplitude;
        amplitude *= 0.5;   // each layer counts half as much...
        frequency *= 2;     // ...and has details twice as small
    }
    return total / sum;
}

/** "#5a5a5a" → [90, 90, 90] */
function hexToRgb(hex) {
    const value = parseInt(hex.replace('#', ''), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/* ------------------------------------------------------------
   ALTITUDE
   ------------------------------------------------------------ */
/**
 * Builds the altitude function of a planet.
 * @param {Object} settings - see createPlanet
 * @returns {(x: number, y: number, z: number) => number} altitude (0 = ocean → 1 = highest)
 *   for a point (x, y, z) on a sphere of radius 1
 */
function createAltitude({ seed, continentSize, seaLevel, landRise, hilliness, coastHeight }) {
    // Bigger continents = slower noise (fewer, larger shapes)
    const continentScale = 1 / continentSize;
    return (x, y, z) => {
        // Where the land is: noise above "sea level" = land. The further above,
        // the higher: the ground rises gradually from the coast inland, so the
        // contour lines are nicely spaced (not all crowded on the coast).
        const landNoise = layeredNoise(x * continentScale, y * continentScale, z * continentScale, seed, 4);
        const rise = Math.min(1, Math.max(0, landNoise - seaLevel) * landRise);
        // Hills: a second, more detailed noise, only on land
        const hills = layeredNoise(x * 3 + 11, y * 3 + 7, z * 3 + 5, seed + 101, 3);
        const inland = rise * (1 - hilliness + hilliness * hills * 2) / (1 + hilliness);

        // Coastal cliff: land starts one step above the sea instead of at 0.
        // "shore" goes from 0 (sea) to 1 (land) over a very short distance,
        // so the continents stand out like plateaus above the oceans.
        const shore = Math.min(1, Math.max(0, (landNoise - seaLevel) / 0.012));
        return shore * coastHeight + inland * (1 - coastHeight);
    };
}

/**
 * Turns a smooth altitude into "terraces", like a topographic model made of
 * stacked cut-out layers: flat steps with a small cliff at each contour level.
 * @param {number} height - smooth altitude (0 → 1)
 * @param {number} levels - number of contour levels (one step per level)
 * @param {number} strength - 0 = smooth slopes, 1 = sharp steps
 * @returns {number} terraced altitude
 */
function terrace(height, levels, strength) {
    if (height <= 0) return 0;
    const level = height * levels;
    const step = Math.floor(level);
    // Inside a step: flat for most of it, then rises quickly to the next level
    const inStep = level - step;
    const rise = inStep < 0.75 ? 0 : (inStep - 0.75) / 0.25;
    const stepped = (step + rise * rise * (3 - 2 * rise)) / levels;
    return height + (stepped - height) * strength;
}

/* ------------------------------------------------------------
   PUBLIC
   ------------------------------------------------------------ */
/**
 * Creates the planet's shape (geometry with relief) and its texture
 * (ground shades + contour lines).
 * @param {Object} settings
 * @param {number} settings.radius - radius of the oceans (3D units)
 * @param {number} settings.segments - smoothness of the shape (more = finer relief, heavier)
 * @param {number} settings.seed - picks the continents (any whole number)
 * @param {number} settings.reliefHeight - how high the highest land rises (share of the radius, e.g. 0.1)
 * @param {number} settings.terraceStrength - 0 = smooth relief, 1 = sharp steps at each contour level
 * @param {number} settings.hillshade - strength of the relief shading drawn on the map (0 = none)
 * @param {number} settings.continentSize - size of the continents (bigger = fewer, larger)
 * @param {number} settings.seaLevel - share of the surface under water (0 → 1, higher = more ocean)
 * @param {number} settings.landRise - how fast land rises inland (higher = steeper, more lines)
 * @param {number} settings.coastHeight - height of the cliff between sea and land (0 = none, 0.3 = high)
 * @param {number} settings.hilliness - how bumpy the land is (0 = flat plateaus, 1 = very hilly)
 * @param {number} settings.contourCount - number of contour lines from the coast to the highest point
 * @param {number} settings.contourWidth - thickness of the lines (texture pixels)
 * @param {string} settings.oceanColor - color of the oceans
 * @param {string} settings.lowLandColor - color of the land at the coast
 * @param {string} settings.highLandColor - color of the highest land (in between: blended)
 * @param {string} settings.lineColor - color of the contour lines
 * @returns {{ geometry: THREE.BufferGeometry, texture: THREE.CanvasTexture }}
 */
export function createPlanet(settings) {
    const altitude = createAltitude(settings);

    /* ---------- Shape: push every point of the sphere outwards ---------- */
    const geometry = new THREE.SphereGeometry(settings.radius, settings.segments * 2, settings.segments);
    const positions = geometry.attributes.position;
    const point = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).normalize(); // direction from the center
        const height = terrace(altitude(point.x, point.y, point.z), settings.contourCount, settings.terraceStrength);
        point.multiplyScalar(settings.radius * (1 + height * settings.reliefHeight));
        positions.setXYZ(i, point.x, point.y, point.z);
    }
    // Recompute the surface orientation (normals) so the light shapes the relief
    geometry.computeVertexNormals();

    /* ---------- Texture: altitude of every pixel of the "world map" ---------- */
    const heights = new Float32Array(TEXTURE_WIDTH * TEXTURE_HEIGHT);
    for (let py = 0; py < TEXTURE_HEIGHT; py++) {
        // Pixel row → latitude, pixel column → longitude, converted the same way
        // Three.js wraps the image around its sphere (so map and shape match)
        const polar = ((py + 0.5) / TEXTURE_HEIGHT) * Math.PI;      // 0 = north pole → π = south pole
        for (let px = 0; px < TEXTURE_WIDTH; px++) {
            const around = ((px + 0.5) / TEXTURE_WIDTH) * Math.PI * 2; // 0 → full turn
            const x = -Math.cos(around) * Math.sin(polar);
            const y = Math.cos(polar);
            const z = Math.sin(around) * Math.sin(polar);
            heights[py * TEXTURE_WIDTH + px] = altitude(x, y, z);
        }
    }

    const canvas = document.createElement('canvas');
    canvas.width = TEXTURE_WIDTH;
    canvas.height = TEXTURE_HEIGHT;
    const context = canvas.getContext('2d');
    const image = context.createImageData(TEXTURE_WIDTH, TEXTURE_HEIGHT);
    // Colors as plain [r, g, b] (0 → 255), written as-is into the image
    const ocean = hexToRgb(settings.oceanColor);
    const lowLand = hexToRgb(settings.lowLandColor);
    const highLand = hexToRgb(settings.highLandColor);
    // Highest altitude of this planet, to spread the land colors from coast to peak
    let highest = 0;
    for (const height of heights) highest = Math.max(highest, height);
    const line = hexToRgb(settings.lineColor);

    // Same terraces as the shape, for the shading below
    const stepped = heights.map((height) => terrace(height, settings.contourCount, settings.terraceStrength));
    const steppedAt = (px, py) =>
        stepped[Math.min(TEXTURE_HEIGHT - 1, Math.max(0, py)) * TEXTURE_WIDTH + ((px + TEXTURE_WIDTH) % TEXTURE_WIDTH)];

    for (let py = 0; py < TEXTURE_HEIGHT; py++) {
        // On a "world map", rows near the poles are stretched sideways (a whole
        // row = a tiny circle on the sphere). Neighbors in the same row are
        // really closer than they look: correct for it, or lines get fat there.
        const rowStretch = 1 / Math.max(0.05, Math.sin(((py + 0.5) / TEXTURE_HEIGHT) * Math.PI));
        for (let px = 0; px < TEXTURE_WIDTH; px++) {
            const i = py * TEXTURE_WIDTH + px;
            const height = heights[i];

            // Contour lines: altitude levels 1, 2, 3... (level 0 = sea).
            // A tiny offset puts the first line right on the coast.
            const level = (height - 0.001) * settings.contourCount;
            const fromLine = Math.abs(level - Math.round(level)); // distance to the nearest level
            // How fast the altitude changes here (steep = lines close together),
            // so every line gets the same thickness in pixels
            const right = heights[py * TEXTURE_WIDTH + ((px + 1) % TEXTURE_WIDTH)];
            const below = heights[Math.min(TEXTURE_HEIGHT - 1, py + 1) * TEXTURE_WIDTH + px];
            const slope = Math.hypot((right - height) * rowStretch, below - height) * settings.contourCount;
            const isLine = height > 0.0005 && fromLine / Math.max(slope, 1e-5) < settings.contourWidth / 2;

            // Colors by altitude, like a relief map: ocean (dark), then the land
            // gets lighter the higher it is → the eye reads the height
            const isLand = height > 0.0005;
            const altitudeShare = height / Math.max(highest, 1e-5); // 0 at the coast → 1 at the peak

            // "Hillshade", like on printed relief maps: slopes facing a light
            // coming from the top-left (north-west) are lighter, the others darker.
            // With the terraces, each small cliff gets a light side and a dark side.
            const slopeX = (steppedAt(px + 1, py) - steppedAt(px - 1, py)) * rowStretch;
            const slopeY = steppedAt(px, py + 1) - steppedAt(px, py - 1);
            const facing = (slopeX + slopeY) * TEXTURE_WIDTH / 2; // > 0 = faces the light
            const shade = Math.min(1.8, Math.max(0.35, 1 + facing * settings.hillshade));

            for (let c = 0; c < 3; c++) {
                const ground = isLand ? lowLand[c] + (highLand[c] - lowLand[c]) * altitudeShare : ocean[c];
                image.data[i * 4 + c] = isLine ? line[c] : Math.min(255, ground * shade);
            }
            image.data[i * 4 + 3] = 255;
        }
    }
    context.putImageData(image, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; // the colors above are "screen" colors
    return { geometry, texture };
}
