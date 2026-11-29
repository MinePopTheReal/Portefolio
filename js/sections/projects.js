/* ============================================================
   PROJECTS SECTION — builds the project cards
   Data source: data/projects.json
   ============================================================ */

/**
 * Builds the HTML of one project card.
 * @param {Object} project - one entry of projects.json
 * @returns {string} the card's HTML
 */
function createProjectCard(project) {
    // Image, or a text placeholder when the project has none (image: null)
    const mediaHtml = project.image
        ? `<img src="${project.image}" alt="" loading="lazy">`
        : `<div class="project-card__placeholder" aria-hidden="true">[ pas d'image ]</div>`;

    // One <span class="tag"> per technology
    const tagsHtml = (project.tags ?? [])
        .map((tag) => `<span class="tag">${tag}</span>`)
        .join('');

    // GitHub link only if the project has one
    const linksHtml = project.githubUrl
        ? `<a href="${project.githubUrl}" class="link" target="_blank" rel="noopener">Code →</a>`
        : '';

    return `
        <article class="card project-card" data-id="${project.id}">
            <div class="project-card__media">${mediaHtml}</div>
            <h3 class="project-card__title">${project.title}</h3>
            <p class="project-card__year">${project.year ?? ''}</p>
            <p class="project-card__description">${project.description}</p>
            <div class="project-card__tags">${tagsHtml}</div>
            <div class="project-card__links">${linksHtml}</div>
        </article>
    `;
}

/**
 * Renders all project cards into the #projects-grid element.
 * @param {Array} projects - content of projects.json
 */
export function renderProjects(projects) {
    const grid = document.getElementById('projects-grid');
    if (!grid) return;

    if (projects.length === 0) {
        grid.innerHTML = '<p class="visually-hidden">Aucun projet disponible.</p>';
        return;
    }

    grid.innerHTML = projects.map(createProjectCard).join('');
}
