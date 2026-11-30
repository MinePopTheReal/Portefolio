/* ============================================================
   NAME WEIGHT — "weight wave" on the name in the hero: the letters
   close to the mouse get bolder, the others stay thin, like a lens
   following the cursor. Works because Epilogue is a VARIABLE
   font: font-weight can take any value (e.g. 437) and be animated.

   - Each letter is wrapped in its own <span> (done here, from the text
     written in index.html), so each one can get its own weight.
   - Touch screens / "reduce motion": no effect, the name stays at restWeight.
   ============================================================ */
import { pointer } from './pointer.js';

/* ------------------------------------------------------------
   SETTINGS
   ------------------------------------------------------------ */
const CONFIG = {
    thinWeight: 200,    // weight of the letters far from the mouse (Epilogue: 100 → 900)
    boldWeight: 800,    // weight of the letter right under the mouse
    restWeight: 600,    // weight without mouse (touch screens, mouse outside the window)
    radius: 220,        // distance (px) around the mouse where letters get bolder
    smoothing: 0.12,    // how fast weights follow (0 → 1, higher = more reactive)
};

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Splits the element's text into one <span> per letter (words kept together,
 * so a line break can only happen between words).
 * @param {HTMLElement} element
 * @returns {HTMLElement[]} the letter spans
 */
function splitLetters(element) {
    const text = element.textContent.trim();
    // Screen readers read the full name, not letter by letter
    element.setAttribute('aria-label', text);

    element.innerHTML = text
        .split(' ')
        .map((word) => {
            const letters = [...word].map((letter) => `<span class="hero-title__letter">${letter}</span>`).join('');
            return `<span class="hero-title__word" aria-hidden="true">${letters}</span>`;
        })
        .join(' ');

    return [...element.querySelectorAll('.hero-title__letter')];
}

/**
 * Starts the weight wave on the given title.
 * @param {HTMLElement} title
 */
export function initNameWeight(title) {
    const letters = splitLetters(title);
    const weights = letters.map(() => CONFIG.restWeight); // current (smoothed) weight of each letter
    let centers = [];                                     // center of each letter, relative to the title

    /**
     * Measures where each letter's center is. Done once (and on resize),
     * not every frame: the letters move a little when their weight changes,
     * and measuring them live would make the wave "chase itself".
     */
    function measure() {
        letters.forEach((letter) => { letter.style.fontWeight = CONFIG.restWeight; });
        const titleBox = title.getBoundingClientRect();
        centers = letters.map((letter) => {
            const box = letter.getBoundingClientRect();
            return {
                x: box.left - titleBox.left + box.width / 2,
                y: box.top - titleBox.top + box.height / 2,
            };
        });
        letters.forEach((letter, i) => { letter.style.fontWeight = weights[i]; });
    }

    /**
     * Weight each letter should reach, depending on the mouse position.
     * @param {number} i - letter index
     * @param {DOMRect} titleBox - current position of the title on screen
     */
    function targetWeight(i, titleBox) {
        if (!pointer.isActive || prefersReducedMotion.matches) return CONFIG.restWeight;

        const dx = pointer.clientX - (titleBox.left + centers[i].x);
        const dy = pointer.clientY - (titleBox.top + centers[i].y);
        const distance = Math.hypot(dx, dy);

        // 1 under the mouse → 0 at "radius" and beyond, with a soft curve (cosine)
        const closeness = distance < CONFIG.radius
            ? 0.5 + 0.5 * Math.cos((distance / CONFIG.radius) * Math.PI)
            : 0;
        return CONFIG.thinWeight + (CONFIG.boldWeight - CONFIG.thinWeight) * closeness;
    }

    function frame() {
        const titleBox = title.getBoundingClientRect();
        // Hero scrolled out of view: nothing to animate, check again next frame
        if (titleBox.bottom > 0 && titleBox.top < window.innerHeight) {
            letters.forEach((letter, i) => {
                const target = targetWeight(i, titleBox);
                // Move a share of the way each frame → smooth follow (lerp)
                weights[i] += (target - weights[i]) * CONFIG.smoothing;
                // Round: no need to update the page for a 0.01 change
                const rounded = Math.round(weights[i]);
                if (letter.style.fontWeight !== String(rounded)) letter.style.fontWeight = rounded;
            });
        }
        requestAnimationFrame(frame);
    }

    // Positions change when the window is resized or when the font finishes loading
    new ResizeObserver(measure).observe(title);
    document.fonts.ready.then(measure);
    measure();
    requestAnimationFrame(frame);
}
