/* ============================================================
   CONTACT SECTION — e-mail address + "Copy" button
   - Anti-spam: the address is stored in two pieces in index.html
     (data-user / data-domain) and only joined here, so robots that
     read the raw HTML don't find it. Visitors see it normally.
   - The button copies the address to the clipboard, then shows
     "Copié !" for a moment with the decoding effect.
   ============================================================ */
import { scrambleText } from '../effects/scramble.js';
import { t } from '../i18n.js';

const CONFIG = {
    doneDuration: 2000, // how long "Copié !" stays (ms)
};

/**
 * @param {HTMLElement} container - .contact-email (holds data-user and data-domain)
 */
export function initContact(container) {
    const link = container.querySelector('.contact-email__link');
    const button = container.querySelector('.contact-copy');
    const label = button.querySelector('.contact-copy__label');

    // Rebuild the address and fill the link (text + mail app on click)
    const email = `${container.dataset.user}@${container.dataset.domain}`;
    // <wbr> = "may break the line here if needed": on a narrow phone the
    // address wraps right after the @ instead of in the middle of a word
    link.append(`${container.dataset.user}@`, document.createElement('wbr'), container.dataset.domain);
    link.href = `mailto:${email}`;

    let resetTimer = null;

    button.addEventListener('click', async () => {
        try {
            // Clipboard API: only works on https:// or localhost (security rule of browsers)
            await navigator.clipboard.writeText(email);
        } catch {
            // Copy refused (old browser, http://...): fall back to opening the mail app
            window.location.href = `mailto:${email}`;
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
