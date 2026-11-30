/* ============================================================
   CAREER SECTION — "map itinerary" pinned on screen while scrolling
   Data source: data/career.json (displayed in the file's order)

   How it works:
   - The section is taller than the screen; its content (.career-window)
     stays stuck to the screen thanks to CSS "position: sticky".
   - While scrolling through the section, a progress goes from 0 to 1.
     It fills the vertical line and "reaches" the steps one by one.
   - A reached step appears with a scramble effect; the top bar shows
     the current step number and its GPS coordinates.
   - Descriptions open on hover (desktop) or on click / tap.
   - Texts can be bilingual in the JSON ({ "fr": "…", "en": "…" }):
     they are updated in place when the language changes.
   ============================================================ */
import { scrambleText, setText } from '../effects/scramble.js';
import { t, pick, onLanguageChange } from '../i18n.js';

/* ------------------------------------------------------------
   SETTINGS
   ------------------------------------------------------------ */
const CONFIG = {
    scrollPerStep: 0.6,   // scroll distance between two steps (share of the screen height)
    endPause: 0.6,        // extra scroll after the last step, to read before moving on
    startAt: 0.25,        // the first step appears when the section's top reaches this
                          // share of the screen height (0 = top edge)
};

/**
 * Formats a number on two digits: 3 → "03"
 * @param {number} value
 * @returns {string}
 */
function twoDigits(value) {
    return String(value).padStart(2, '0');
}

/**
 * Builds the HTML of one step of the itinerary.
 * @param {Object} item - one entry of career.json
 * @param {number} index - position in the list (0 = first)
 * @returns {string} the step's HTML
 */
function createStep(item, index) {
    const detailsId = `career-details-${index}`;
    // Label of the "type" value ("education" → "Formation"), from the dictionaries
    const typeLabel = item.type ? t(`career.types.${item.type}`) : '';
    const period = pick(item.period);
    const title = pick(item.title);

    // data-text = the final text, used by the scramble effect when the step appears.
    // data-field = which JSON field the element shows (used to translate it later).
    return `
        <li class="career-step">
            <span class="career-step__marker" aria-hidden="true"></span>
            <button class="career-step__header" type="button" aria-expanded="false" aria-controls="${detailsId}">
                <span class="career-step__meta">
                    <span class="career-step__number">${twoDigits(index + 1)}</span>
                    <span class="career-step__period" data-field="period" data-text="${period}">${period}</span>
                    <span class="career-step__toggle" aria-hidden="true">+</span>
                </span>
                <span class="career-step__title" data-field="title" data-text="${title}">${title}</span>
                <span class="career-step__organization" data-field="organization">${pick(item.organization)}</span>
            </button>
            <div class="career-step__details" id="${detailsId}">
                <div class="career-step__details-inner">
                    <p class="career-step__type">${typeLabel}</p>
                    <p class="career-step__description" data-field="description">${pick(item.description)}</p>
                </div>
            </div>
        </li>
    `;
}

/**
 * Renders the itinerary and starts its scroll behavior.
 * @param {Array} items - content of career.json
 */
export function initCareer(items) {
    const section = document.getElementById('career');
    const list = document.getElementById('career-steps');
    const route = list?.parentElement;
    const line = route?.querySelector('.career-route__line');
    const fill = document.getElementById('career-fill');
    const counter = document.getElementById('career-counter');
    const coordinates = document.getElementById('career-coordinates');
    if (!section || !list || items.length === 0) return;

    list.innerHTML = items.map(createStep).join('');
    const steps = [...list.querySelectorAll('.career-step')];
    const count = steps.length;

    // Section height: one screen + the scroll needed to go through all steps.
    // The CSS reads this variable (see .section--career in career.css).
    const extraScreens = (count - 1) * CONFIG.scrollPerStep + CONFIG.endPause;
    section.style.setProperty('--career-extra-screens', extraScreens);

    /* ---------- Open / close a description on click (or tap) ---------- */
    steps.forEach((step) => {
        const button = step.querySelector('.career-step__header');
        button.addEventListener('click', () => {
            const isOpen = step.classList.toggle('is-open');
            button.setAttribute('aria-expanded', isOpen); // tells screen readers
        });
    });

    /* ---------- Scroll: fill the line and reveal the steps ---------- */
    let currentIndex = -2; // index of the last reached step (-1 = none yet, -2 = never updated)

    /**
     * Vertical position (px, inside the list) of a step's marker center.
     * @param {number} index
     * @returns {number}
     */
    function markerY(index) {
        const marker = steps[index].querySelector('.career-step__marker');
        return steps[index].offsetTop + marker.offsetTop + marker.offsetHeight / 2;
    }

    /**
     * Shows the steps up to newIndex (and hides the ones after it).
     * @param {number} newIndex - last reached step (-1 = none)
     */
    function setCurrentStep(newIndex) {
        steps.forEach((step, i) => {
            const wasReached = step.classList.contains('is-reached');
            const isReached = i <= newIndex;
            step.classList.toggle('is-reached', isReached);
            step.classList.toggle('is-current', i === newIndex);

            // Just appeared → decode its texts
            if (isReached && !wasReached) {
                step.querySelectorAll('[data-text]').forEach((element) => {
                    scrambleText(element, element.dataset.text, { duration: 700 });
                });
            }
        });

        // Top bar: counter and coordinates of the current step
        scrambleText(counter, `${twoDigits(newIndex + 1)}/${twoDigits(count)}`, { duration: 400 });
        const place = newIndex >= 0 ? items[newIndex].coordinates ?? '' : '';
        scrambleText(coordinates, place, { duration: 700 });

        currentIndex = newIndex;
    }

    function update() {
        const windowHeight = window.innerHeight;
        const rect = section.getBoundingClientRect();

        // Progress through the section: 0 when it starts being pinned, 1 when it un-pins
        const scrollable = section.offsetHeight - windowHeight;
        const progress = Math.min(1, Math.max(0, -rect.top / scrollable));

        // Position along the route: 0 = first step ... count-1 = last step
        // (the route is complete before the end pause)
        const routeShare = ((count - 1) * CONFIG.scrollPerStep) / extraScreens;
        const position = count > 1 ? Math.min(1, progress / routeShare) * (count - 1) : 0;

        // Nothing reached until the section is well into the screen
        const hasStarted = rect.top <= windowHeight * CONFIG.startAt;
        const newIndex = hasStarted ? Math.floor(position + 0.001) : -1;
        if (newIndex !== currentIndex) setCurrentStep(newIndex);

        // Line: from the first marker to the last one; the fill follows the position
        const firstY = markerY(0);
        const lastY = markerY(count - 1);
        line.style.top = `${firstY}px`;
        line.style.height = `${lastY - firstY}px`;

        let fillY = firstY;
        if (hasStarted) {
            const before = Math.floor(position);
            const after = Math.min(count - 1, before + 1);
            const fraction = position - before;
            fillY = markerY(before) + (markerY(after) - markerY(before)) * fraction;
        }
        fill.style.height = `${fillY - firstY}px`;

        // Long lists: if the current step goes below 70% of the space left
        // under the route's top, slide the list (and its line) up to keep it visible
        const availableHeight = windowHeight - route.getBoundingClientRect().top;
        const shift = Math.max(0, fillY - availableHeight * 0.7);
        list.style.transform = `translateY(${-shift}px)`;
        line.style.transform = `translateY(${-shift}px)`;
    }

    /* ---------- Language change: translate the steps in place ---------- */
    onLanguageChange(() => {
        steps.forEach((step, i) => {
            const item = items[i];
            step.querySelectorAll('[data-field]').forEach((element) => {
                const text = pick(item[element.dataset.field]);
                if (element.dataset.text !== undefined) element.dataset.text = text;
                // Visible short texts decode, the rest changes directly
                const isShort = element.dataset.text !== undefined;
                if (isShort && step.classList.contains('is-reached')) scrambleText(element, text, { duration: 500 });
                else setText(element, text);
            });
            const type = step.querySelector('.career-step__type');
            setText(type, item.type ? t(`career.types.${item.type}`) : '');
        });
        scheduleUpdate(); // longer / shorter texts move the markers
    });

    // Recalculate on scroll (once per frame at most) and when sizes change
    let isScheduled = false;
    function scheduleUpdate() {
        if (isScheduled) return;
        isScheduled = true;
        requestAnimationFrame(() => {
            isScheduled = false;
            update();
        });
    }
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    // Opening a description changes the list's height → markers move
    new ResizeObserver(scheduleUpdate).observe(list);

    update();
}
