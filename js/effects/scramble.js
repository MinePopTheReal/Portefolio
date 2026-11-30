/* ============================================================
   SCRAMBLE — "decoding" text effect: random characters that settle,
   from left to right, into the final text (like a terminal).

   Usage:  import { scrambleText } from '../effects/scramble.js';
           scrambleText(element, 'New text');
   ============================================================ */

// Characters used while scrambling
const GLYPHS = '!<>-_/[]{}=+*^?#01';

// Visitors who asked their system to "reduce motion" get the text directly
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Animation currently running on each element (to stop it if a new one starts).
// WeakMap = a list "element → value" that forgets elements removed from the page.
const runningAnimations = new WeakMap();

/**
 * Animates an element's text towards finalText.
 * @param {HTMLElement} element
 * @param {string} finalText
 * @param {Object} [options]
 * @param {number} [options.duration=600] - total duration in milliseconds
 * @param {number} [options.window=Infinity] - how many characters are scrambled at once,
 *   just after the settled part. Infinity = the whole rest of the text (strong effect);
 *   a small number (e.g. 2) = a small "cursor" sweeping over readable text (subtle effect).
 */
export function scrambleText(element, finalText, { duration = 600, window = Infinity } = {}) {
    cancelAnimationFrame(runningAnimations.get(element));

    if (prefersReducedMotion.matches) {
        element.textContent = finalText;
        return;
    }

    const start = performance.now();

    function frame(now) {
        const progress = Math.min(1, (now - start) / duration);
        // Number of characters already "settled" (final), from the left
        const settledCount = Math.floor(progress * finalText.length);

        // Real text on the left, random glyphs on the right
        // (spaces kept, so words keep their shape while decoding)...
        const scrambledEnd = Math.min(finalText.length, settledCount + window);
        element.textContent = randomGlyphs(finalText.slice(0, scrambledEnd), settledCount)
            // ...and, with a small window, the real text again after the scrambled part
            + finalText.slice(scrambledEnd);

        if (progress < 1) {
            runningAnimations.set(element, requestAnimationFrame(frame));
        }
    }

    runningAnimations.set(element, requestAnimationFrame(frame));
}

/**
 * Sets an element's text directly, stopping any scramble running on it
 * (otherwise the running animation would overwrite the new text).
 * @param {HTMLElement} element
 * @param {string} text
 */
export function setText(element, text) {
    cancelAnimationFrame(runningAnimations.get(element));
    element.textContent = text;
}

/**
 * Replaces an element's text with random glyphs of the same shape
 * (same length, spaces kept): the text stays "encoded", unreadable.
 * Stops any scramble animation running on that element.
 * @param {HTMLElement} element
 * @param {string} text - the real text (only its length and spaces are used)
 */
export function garbleText(element, text) {
    cancelAnimationFrame(runningAnimations.get(element));
    element.textContent = randomGlyphs(text, 0);
}

/**
 * Builds the text shown while scrambling: the first `settledCount` characters
 * are the real ones, the rest are random glyphs (spaces stay spaces).
 * @param {string} text
 * @param {number} settledCount
 * @returns {string}
 */
function randomGlyphs(text, settledCount) {
    let result = text.slice(0, settledCount);
    for (let i = settledCount; i < text.length; i++) {
        const char = text[i];
        result += char === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    }
    return result;
}
