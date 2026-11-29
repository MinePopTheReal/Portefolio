/* ============================================================
   DOT GRID — background grid of small squares on the hero,
   pushed away by an invisible "shield" around the mouse cursor
   and pulled back to their place by a spring.

   Each dot has a TARGET: its home on the grid, or the edge of the
   shield when its home is inside the shield. A spring moves the dot
   towards its target, with a little bounce (elastic effect).

   Drawn with the plain Canvas 2D API (no Three.js needed here).
   Desktop only: on touch screens there is no cursor, so the dots
   simply stay still.
   ============================================================ */

/* ------------------------------------------------------------
   SETTINGS — tweak the grid from here
   ------------------------------------------------------------ */
const CONFIG = {
    spacing: 24,          // distance between two dots at rest (px)
    dotSize: 4,           // size of one dot (px), same as the sphere's squares
    dotColor: '#3a3a3a',  // discreet gray

    shieldRadius: 120,    // radius of the invisible shield around the cursor (px)

    // Spring that moves each dot towards its target (home, or the shield's edge).
    // stiffness: higher = moves faster.
    // damping: closer to 1 = more bounce, lower = calmer (0.8 → light elastic).
    springStiffness: 0.06,
    springDamping: 0.82,
};

/**
 * Starts the dot grid.
 * @param {HTMLCanvasElement} canvas - the canvas inside the hero
 */
export function initDotGrid(canvas) {
    const ctx = canvas.getContext('2d');

    // One entry per dot. Typed arrays (Float32Array) = fast lists of numbers.
    let homeX, homeY;   // resting position (on the grid)
    let x, y;           // current position
    let vx, vy;         // current speed
    let count = 0;      // number of dots

    // Last known mouse position on screen (far away = no effect)
    const mouse = { clientX: -9999, clientY: -9999 };

    let isVisible = true;   // false when the hero is scrolled out of view
    let lastTime = performance.now();

    /* ---------- Grid creation (on start and on resize) ---------- */
    function resize() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const pixelRatio = window.devicePixelRatio;

        // Canvas resolution = physical pixels, so dots stay sharp
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        // From now on, draw in CSS pixels; the canvas converts to physical ones
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        // Place dots on a regular grid, half a spacing away from the edges
        const columns = Math.ceil(width / CONFIG.spacing);
        const rows = Math.ceil(height / CONFIG.spacing);
        count = columns * rows;

        homeX = new Float32Array(count);
        homeY = new Float32Array(count);
        vx = new Float32Array(count); // starts at 0 = not moving
        vy = new Float32Array(count);

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < columns; col++) {
                const i = row * columns + col;
                homeX[i] = (col + 0.5) * CONFIG.spacing;
                homeY[i] = (row + 0.5) * CONFIG.spacing;
            }
        }
        // Every dot starts at home (slice() = copy of the list)
        x = homeX.slice();
        y = homeY.slice();
    }

    /* ---------- Physics: one small step of movement ---------- */
    // step = duration of this frame, counted in 60fps frames (see animate())
    function update(step) {
        // Mouse position relative to the canvas (it moves when the page scrolls)
        const rect = canvas.getBoundingClientRect();
        const mouseX = mouse.clientX - rect.left;
        const mouseY = mouse.clientY - rect.top;

        // Damping adjusted to the frame duration (see the tip in animate())
        const damping = Math.pow(CONFIG.springDamping, step);

        for (let i = 0; i < count; i++) {
            // 1. Target: where does this dot want to be?
            //    - by default, at home
            //    - if home is inside the shield, on the shield's edge instead
            //      (in the same direction from the cursor)
            let targetX = homeX[i];
            let targetY = homeY[i];

            const dx = homeX[i] - mouseX;
            const dy = homeY[i] - mouseY;
            const distance = Math.hypot(dx, dy);

            if (distance < CONFIG.shieldRadius && distance > 0.01) {
                // dx / distance = direction (length 1) from the cursor towards home
                targetX = mouseX + (dx / distance) * CONFIG.shieldRadius;
                targetY = mouseY + (dy / distance) * CONFIG.shieldRadius;
            }

            // 2. Spring: accelerate towards the target (further away = stronger pull)
            vx[i] += (targetX - x[i]) * CONFIG.springStiffness * step;
            vy[i] += (targetY - y[i]) * CONFIG.springStiffness * step;

            // 3. Damping: lose a bit of speed each frame, so the dot settles down
            vx[i] *= damping;
            vy[i] *= damping;

            // 4. Move
            x[i] += vx[i] * step;
            y[i] += vy[i] * step;
        }
    }

    /* ---------- Drawing ---------- */
    function draw() {
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
        ctx.fillStyle = CONFIG.dotColor;

        // Snap each dot to a physical pixel: avoids blurry half-pixel edges
        const pixelRatio = window.devicePixelRatio;
        const half = CONFIG.dotSize / 2;

        for (let i = 0; i < count; i++) {
            const px = Math.round((x[i] - half) * pixelRatio) / pixelRatio;
            const py = Math.round((y[i] - half) * pixelRatio) / pixelRatio;
            ctx.fillRect(px, py, CONFIG.dotSize, CONFIG.dotSize);
        }
    }

    /* ---------- Animation loop ---------- */
    function animate(now) {
        // Tip: screens refresh 60, 120 or 144 times per second. "step" measures
        // this frame's duration in 60fps frames (1 at 60fps, 0.5 at 120fps), so
        // the movement has the same speed on every screen.
        const step = Math.min((now - lastTime) / (1000 / 60), 3); // capped: after a pause, no huge jump
        lastTime = now;

        if (isVisible) {
            update(step);
            draw();
        }
        requestAnimationFrame(animate);
    }

    /* ---------- Events ---------- */
    // pointermove + pointerType 'mouse': ignores fingers on touch screens
    window.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        mouse.clientX = event.clientX;
        mouse.clientY = event.clientY;
    });

    // Mouse leaves the window → shield goes away, dots return home
    document.documentElement.addEventListener('mouseleave', () => {
        mouse.clientX = -9999;
        mouse.clientY = -9999;
    });

    // Recreate the grid when the canvas size changes
    new ResizeObserver(resize).observe(canvas);

    // Pause the work while the hero is off-screen (saves battery)
    new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
    }).observe(canvas);

    resize();
    requestAnimationFrame(animate);
}
