/* ============================================================
   PROJECTS SECTION — square carousel pinned on screen while scrolling
   Data source: data/projects.json (displayed in the file's order)

   How it works:
   - Like Career, the section is taller than the screen and its content
     (.projects-window) stays stuck to the screen (CSS "position: sticky").
   - While scrolling through the section, the scroll position picks the
     current project (0, 1, 2...). The carousel then slides to it with a
     small spring, so it always stops neatly on a project.
   - The current project is centered; its neighbors are dimmed on the sides
     and their titles stay scrambled until they become the current one.
   - Clicking a project opens its GitHub page (if it has one).
   - Title and description can be bilingual in the JSON
     ({ "fr": "…", "en": "…" }): updated in place when the language changes.
   ============================================================ */
import { scrambleText, garbleText, setText } from '../effects/scramble.js';
import { t, pick, onLanguageChange } from '../i18n.js';
import { renderProjectVisual } from './project-visual.js';
import { initFog } from './project-fog.js';

/* ------------------------------------------------------------
   SETTINGS
   ------------------------------------------------------------ */
const CONFIG = {
    scrollPerProject: 0.3,   // scroll distance between two projects (share of the screen height)
    endPause: 0.5,           // extra scroll on the last project before moving on
    // Spring of the sliding movement (same idea as the sphere):
    // stiffness = how strongly it pulls towards the project, damping = how fast it calms down.
    // 0.025 / 0.78 ≈ 0.35 s to arrive, with a tiny 1% overshoot.
    springStiffness: 0.025,
    springDamping: 0.78,
};

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Formats a number on two digits: 3 → "03"
 * @param {number} value
 * @returns {string}
 */
function twoDigits(value) {
    return String(value).padStart(2, '0');
}

/**
 * Builds the HTML of one project of the carousel.
 * @param {Object} project - one entry of projects.json
 * @param {number} index - position in the list (0 = first)
 * @returns {string} the project's HTML
 */
function createProject(project, index) {
    const tags = (project.tags ?? []).join(' / ');
    const title = pick(project.title);

    // The inside of the project: square with the viewfinder corners, then the caption
    const content = `
        <div class="project__frame">
            <!-- Dithered picture, drawn by project-visual.js (image or generated map) -->
            <canvas class="project__visual" aria-hidden="true"></canvas>
            <span class="project__corner project__corner--tl" aria-hidden="true"></span>
            <span class="project__corner project__corner--tr" aria-hidden="true"></span>
            <span class="project__corner project__corner--bl" aria-hidden="true"></span>
            <span class="project__corner project__corner--br" aria-hidden="true"></span>
            ${project.githubUrl ? '<span class="project__hint" aria-hidden="true">GitHub ↗</span>' : ''}
        </div>
        <div class="project__caption">
            <p class="project__meta">
                <span class="project__number">03.${twoDigits(index + 1)}</span>
                <span>${project.year ?? ''}</span>
            </p>
            <!-- aria-label: screen readers always get the real title, even while it is scrambled -->
            <h3 class="project__title" data-text="${title}" aria-label="${title}">${title}</h3>
            <p class="project__tags">${tags}</p>
            <p class="project__description">${pick(project.description)}</p>
        </div>
    `;

    // With a GitHub link: the whole project is a link opening a new tab.
    // rel="noopener" = the opened page can't control this one (security habit).
    const inner = project.githubUrl
        ? `<a class="project__link" href="${project.githubUrl}" target="_blank" rel="noopener"
              aria-label="${title} — ${t('projects.githubLabel')}">${content}</a>`
        : `<div class="project__link">${content}</div>`;

    return `<li class="project">${inner}</li>`;
}

/**
 * Renders the carousel and starts its scroll behavior.
 * @param {Array} projects - content of projects.json
 */
export function initProjects(projects) {
    const section = document.getElementById('projects');
    const track = document.getElementById('projects-track');
    const counter = document.getElementById('projects-counter');
    const yearLabel = document.getElementById('projects-year');
    const scaleFill = document.getElementById('projects-scale-fill');
    const scaleTicks = document.getElementById('projects-scale-ticks');
    if (!section || !track) return;

    if (projects.length === 0) {
        track.innerHTML = `<li class="projects-empty" data-i18n="projects.empty">${t('projects.empty')}</li>`;
        return;
    }

    track.innerHTML = projects.map(createProject).join('');
    scaleTicks.innerHTML = projects
        .map((_, i) => `<li class="projects-scale__tick"><span>${twoDigits(i + 1)}</span></li>`)
        .join('');

    const fogCanvas = document.getElementById('projects-fog');
    if (fogCanvas) initFog(fogCanvas);

    const items = [...track.querySelectorAll('.project')];
    items.forEach((item, i) => {
        renderProjectVisual(item.querySelector('.project__visual'), projects[i]);
    });
    const ticks = [...scaleTicks.children];
    const count = items.length;

    // Section height: one screen + the scroll needed to go through all projects.
    // The CSS reads this variable (see .section--projects in projects.css).
    const extraScreens = (count - 1) * CONFIG.scrollPerProject + CONFIG.endPause;
    section.style.setProperty('--projects-extra-screens', extraScreens);

    /* ---------- Current project ---------- */
    let currentIndex = -1;

    /**
     * Marks newIndex as the current project and updates the labels.
     * @param {number} newIndex
     */
    function setCurrentProject(newIndex) {
        items.forEach((item, i) => {
            const isCurrent = i === newIndex;
            const wasCurrent = item.classList.contains('is-current');
            item.classList.toggle('is-current', isCurrent);
            // Only the current project can be reached with the Tab key:
            // the others are (partly) off screen.
            item.querySelector('a')?.setAttribute('tabindex', isCurrent ? '0' : '-1');

            // Title: readable only on the current project, scrambled on the others.
            // It "decodes" when the project arrives in the center.
            const title = item.querySelector('.project__title');
            if (isCurrent && !wasCurrent) {
                scrambleText(title, title.dataset.text, { duration: 700 });
            } else if (!isCurrent) {
                garbleText(title, title.dataset.text);
            }
        });
        ticks.forEach((tick, i) => {
            tick.classList.toggle('is-reached', i <= newIndex);
            tick.classList.toggle('is-current', i === newIndex);
        });

        scrambleText(counter, `${twoDigits(newIndex + 1)}/${twoDigits(count)}`, { duration: 400 });
        scrambleText(yearLabel, String(projects[newIndex].year ?? ''), { duration: 400 });

        currentIndex = newIndex;
    }

    /**
     * Reads the scroll position and returns the project it points to.
     * @returns {number} index of the project (0 → count-1)
     */
    function projectFromScroll() {
        const rect = section.getBoundingClientRect();
        const scrollable = section.offsetHeight - window.innerHeight;
        const progress = Math.min(1, Math.max(0, -rect.top / scrollable));

        // Share of the section used to go through the projects (the rest is the end pause)
        const routeShare = ((count - 1) * CONFIG.scrollPerProject) / extraScreens;
        const position = count > 1 ? Math.min(1, progress / routeShare) * (count - 1) : 0;

        // Math.round: switches to the next project halfway between two
        return Math.round(position);
    }

    /* ---------- Sliding animation (spring) ---------- */
    let shown = 0;        // project currently shown, with decimals while moving (1.5 = between 2nd and 3rd)
    let speed = 0;
    let isAnimating = false;
    let lastTime = 0;

    /** Moves the track and the scale fill to match `shown`. */
    function render() {
        const viewportCenter = track.parentElement.clientWidth / 2;
        const projectWidth = items[0].offsetWidth;
        // Distance from one project to the next (width + gap)
        const step = count > 1 ? items[1].offsetLeft - items[0].offsetLeft : 0;

        // Shift so that project number `shown` sits in the middle of the screen
        const offset = viewportCenter - projectWidth / 2 - shown * step;
        track.style.transform = `translateX(${offset}px)`;

        const share = count > 1 ? Math.min(1, Math.max(0, shown / (count - 1))) : 0;
        scaleFill.style.width = `${share * 100}%`;
    }

    function animate(now) {
        // Frame-rate independent: step = 1 on a 60 fps screen, 0.5 on 120 fps
        const step = Math.min(3, (now - lastTime) / (1000 / 60));
        lastTime = now;

        speed += (currentIndex - shown) * CONFIG.springStiffness * step;
        speed *= Math.pow(CONFIG.springDamping, step);
        shown += speed * step;

        // A spring never lands exactly on its target: snap when close and almost still
        const hasArrived = Math.abs(currentIndex - shown) < 0.001 && Math.abs(speed) < 0.001;
        if (hasArrived) {
            shown = currentIndex;
            speed = 0;
        }

        render();

        if (hasArrived) {
            isAnimating = false;
        } else {
            requestAnimationFrame(animate);
        }
    }

    function startAnimation() {
        if (prefersReducedMotion.matches) {
            shown = currentIndex; // no movement: jump directly
            render();
            return;
        }
        if (isAnimating) return;
        isAnimating = true;
        lastTime = performance.now();
        requestAnimationFrame(animate);
    }

    /* ---------- Language change: translate the projects in place ---------- */
    onLanguageChange(() => {
        items.forEach((item, i) => {
            const title = pick(projects[i].title);
            const titleElement = item.querySelector('.project__title');
            titleElement.dataset.text = title;
            titleElement.setAttribute('aria-label', title);
            // Same rule as when scrolling: readable only on the current project
            if (i === currentIndex) scrambleText(titleElement, title, { duration: 500 });
            else garbleText(titleElement, title);

            setText(item.querySelector('.project__description'), pick(projects[i].description));
            item.querySelector('a.project__link')?.setAttribute('aria-label', `${title} — ${t('projects.githubLabel')}`);
        });
    });

    /* ---------- Scroll & resize ---------- */
    function onScroll() {
        const newIndex = projectFromScroll();
        if (newIndex !== currentIndex) {
            setCurrentProject(newIndex);
            startAnimation();
        }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', render);

    // Start directly on the right project (no animation on page load)
    setCurrentProject(projectFromScroll());
    shown = currentIndex;
    render();
}
