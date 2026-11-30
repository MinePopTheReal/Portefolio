/* ============================================================
   NAV — numbered navigation in the site header
   - Highlights the link of the section currently on screen (yellow
     number + small diamond).
   - Desktop: a small scrambled "cursor" sweeps over the label when hovered.
   - Mobile: the "Menu" button opens / closes a full-screen list.
   ============================================================ */
import { scrambleText } from '../effects/scramble.js';
import { onLanguageChange } from '../i18n.js';

const CONFIG = {
    // A section becomes "current" when its top goes above this share of the screen height
    activeLine: 0.4,
};

/**
 * Starts the navigation behavior.
 * @param {HTMLElement} nav - the <nav> element
 */
export function initNav(nav) {
    const toggle = nav.querySelector('.nav-toggle');
    const links = [...nav.querySelectorAll('.nav-link')];
    // The section each link points to (data-section="career" → #career)
    const sections = links.map((link) => document.getElementById(link.dataset.section));

    /* ---------- Current section ---------- */
    let activeIndex = -1;

    function updateActive() {
        const line = window.innerHeight * CONFIG.activeLine;
        // Last section whose top is above the line
        let newIndex = 0;
        sections.forEach((section, i) => {
            if (section && section.getBoundingClientRect().top <= line) newIndex = i;
        });
        // At the very bottom of the page, the last section counts as current
        // (it may be too short for its top to reach the line)
        const isAtBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        if (isAtBottom) newIndex = sections.length - 1;

        if (newIndex === activeIndex) return;
        activeIndex = newIndex;
        links.forEach((link, i) => {
            link.classList.toggle('is-active', i === newIndex);
            // Tells screen readers which link is the current location
            if (i === newIndex) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    }

    let isScheduled = false;
    window.addEventListener('scroll', () => {
        if (isScheduled) return;
        isScheduled = true;
        requestAnimationFrame(() => {
            isScheduled = false;
            updateActive();
        });
    }, { passive: true });
    updateActive();

    /* ---------- Hover: label decodes ---------- */
    const labels = links.map((link) => link.querySelector('.nav-link__label'));
    // Number of characters, used by the CSS to give the label a fixed width:
    // the random symbols can never make it wider and push the other links.
    // Recomputed when the language changes ("Projets" → "Projects").
    function setLabelWidths() {
        labels.forEach((label) => label.style.setProperty('--chars', label.dataset.text.length));
    }
    setLabelWidths();
    onLanguageChange(setLabelWidths);

    links.forEach((link, i) => {
        const label = labels[i];
        link.addEventListener('pointerenter', (event) => {
            // window: 2 → only 2 scrambled characters sweep over the word (no "flash")
            if (event.pointerType === 'mouse') scrambleText(label, label.dataset.text, { duration: 350, window: 2 });
        });
    });

    /* ---------- Mobile menu ---------- */
    function setOpen(isOpen) {
        nav.classList.toggle('is-open', isOpen);
        toggle.setAttribute('aria-expanded', isOpen);
        // Page behind the menu can't scroll while it's open
        document.documentElement.style.overflow = isOpen ? 'hidden' : '';
    }

    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    // Choosing a section closes the menu
    links.forEach((link) => link.addEventListener('click', () => setOpen(false)));
    // Escape key closes it too (keyboard users)
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setOpen(false);
    });
}
