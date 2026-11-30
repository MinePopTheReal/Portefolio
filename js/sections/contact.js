/* ============================================================
   CONTACT SECTION — "Copy" button next to the e-mail address
   Copies the address (from data-email) to the clipboard, then shows
   "Copié !" for a moment with the decoding effect.
   ============================================================ */
import { scrambleText } from '../effects/scramble.js';
import { t } from '../i18n.js';

const CONFIG = {
    doneDuration: 2000, // how long "Copié !" stays (ms)
};

/**
 * @param {HTMLButtonElement} button - the copy button
 */
export function initContact(button) {
    const label = button.querySelector('.contact-copy__label');
    let resetTimer = null;

    button.addEventListener('click', async () => {
        try {
            // Clipboard API: only works on https:// or localhost (security rule of browsers)
            await navigator.clipboard.writeText(button.dataset.email);
        } catch {
            // Copy refused (old browser, http://...): fall back to opening the mail app
            window.location.href = `mailto:${button.dataset.email}`;
            return;
        }

        button.classList.add('is-done');
        scrambleText(label, t('contact.copied'), { duration: 400 });

        // Back to "Copier" after a moment (a new click restarts the timer)
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            button.classList.remove('is-done');
            scrambleText(label, label.dataset.text, { duration: 400 }); // "Copier" in the current language
        }, CONFIG.doneDuration);
    });
}
