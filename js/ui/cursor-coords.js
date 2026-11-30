/* ============================================================
   CURSOR COORDINATES — bottom-left readout of the mouse position,
   like a map instrument: "X 0412 · Y 1840".
   X = from the left edge of the window, Y = from the TOP OF THE PAGE
   (so it also changes while scrolling, like a position on the map).
   Mouse only: hidden on touch screens (see layout.css).
   ============================================================ */
import { pointer } from '../hero/pointer.js';

/**
 * Formats a number on 4 digits: 42 → "0042"
 * @param {number} value
 * @returns {string}
 */
function fourDigits(value) {
    return String(Math.max(0, Math.round(value))).padStart(4, '0');
}

/**
 * @param {HTMLElement} readout - element showing the coordinates
 */
export function initCursorCoords(readout) {
    let isScheduled = false;

    function update() {
        isScheduled = false;
        readout.classList.toggle('is-visible', pointer.isActive);
        if (!pointer.isActive) return;
        readout.textContent = `X ${fourDigits(pointer.clientX)} · Y ${fourDigits(pointer.clientY + window.scrollY)}`;
    }

    // Update at most once per frame, when the mouse moves or the page scrolls
    function scheduleUpdate() {
        if (isScheduled) return;
        isScheduled = true;
        requestAnimationFrame(update);
    }
    window.addEventListener('pointermove', scheduleUpdate, { passive: true });
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    document.documentElement.addEventListener('mouseleave', scheduleUpdate);
}
