/* ============================================================
   POINTER — shared mouse position, used by the dot grid and the 3D scene
   Mouse only: fingers on touch screens are ignored on purpose
   (no hover effects on mobile).

   Usage:  import { pointer } from './pointer.js';
           if (pointer.isActive) { ... pointer.clientX, pointer.clientY ... }
   ============================================================ */

export const pointer = {
    clientX: 0,       // position in the window, in CSS pixels (0,0 = top-left)
    clientY: 0,
    isActive: false,  // true while a mouse is over the page
};

// The listeners below are set up once, the first time this file is imported
window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    pointer.isActive = true;
});

// Mouse leaves the window → effects go back to rest
document.documentElement.addEventListener('mouseleave', () => {
    pointer.isActive = false;
});
