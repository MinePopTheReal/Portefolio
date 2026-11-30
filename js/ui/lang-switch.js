/* ============================================================
   LANGUAGE SWITCHER — "FR / EN" at the end of the navigation
   The active language is highlighted (yellow); clicking another one
   switches the whole site (js/i18n.js).
   ============================================================ */
import { setLanguage, getLanguage, onLanguageChange } from '../i18n.js';

/**
 * @param {HTMLElement} switcher - the element holding the [data-lang] buttons
 */
export function initLangSwitch(switcher) {
    const buttons = [...switcher.querySelectorAll('[data-lang]')];

    // Highlights the button of the current language
    function update() {
        buttons.forEach((button) => {
            const isActive = button.dataset.lang === getLanguage();
            button.classList.toggle('is-active', isActive);
            button.setAttribute('aria-pressed', isActive); // "selected" for screen readers
        });
    }

    buttons.forEach((button) => {
        button.addEventListener('click', () => setLanguage(button.dataset.lang));
    });
    onLanguageChange(update);
    update();
}
