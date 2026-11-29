/* ============================================================
   DATA — loads the JSON content files from /data
   ============================================================ */

/**
 * Loads one JSON file from the data/ folder.
 * Never throws: on error it logs the problem and returns an empty array,
 * so one broken file doesn't break the whole page.
 *
 * @param {string} fileName - e.g. "projects.json"
 * @returns {Promise<Array>} the parsed content (an array of objects)
 */
export async function loadData(fileName) {
    try {
        const response = await fetch(`data/${fileName}`);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} — ${response.statusText}`);
        }
        return await response.json();
    } catch (error) {
        console.error(`Could not load ${fileName}:`, error);
        return [];
    }
}
