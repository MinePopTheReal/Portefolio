/* ============================================================
   BACK TO TOP — shows the bottom-right arrow once the hero is
   scrolled past. The click itself is a plain link to #hero
   (smooth scrolling comes from "scroll-behavior: smooth" in base.css).
   ============================================================ */

const CONFIG = {
    showAfter: 0.8, // shown once the page is scrolled by this share of the screen height
};

/**
 * @param {HTMLElement} button - the back-to-top link
 */
export function initBackToTop(button) {
    function update() {
        button.classList.toggle('is-visible', window.scrollY > window.innerHeight * CONFIG.showAfter);
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
}
