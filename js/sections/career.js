/* ============================================================
   CAREER SECTION — builds the education/experience cards
   Data source: data/career.json
   ============================================================ */

// Human-readable label shown on the card for each "type" value of the JSON
const TYPE_LABELS = {
    education: 'Formation',
    experience: 'Expérience',
};

/**
 * Builds the HTML of one career card.
 * @param {Object} item - one entry of career.json
 * @returns {string} the card's HTML
 */
function createCareerCard(item) {
    const typeLabel = TYPE_LABELS[item.type] ?? '';

    return `
        <article class="card career-card">
            <p class="career-card__type">${typeLabel}</p>
            <h3 class="career-card__title">${item.title}</h3>
            <p class="career-card__organization">${item.organization}</p>
            <p class="career-card__period">${item.period}</p>
            <p class="career-card__description">${item.description}</p>
        </article>
    `;
}

/**
 * Renders all career cards into the #career-grid element.
 * @param {Array} items - content of career.json
 */
export function renderCareer(items) {
    const grid = document.getElementById('career-grid');
    if (!grid) return;

    if (items.length === 0) {
        grid.innerHTML = '<p class="visually-hidden">Aucune donnée de parcours disponible.</p>';
        return;
    }

    // Build every card, then insert them all at once
    grid.innerHTML = items.map(createCareerCard).join('');
}
