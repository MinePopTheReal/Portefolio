/* ============================================================
   I18N ("internationalization") — the site in several languages
   (French / English) on ONE page, without reloading.

   How it works:
   - In index.html, each translatable text has a key:
       <p data-i18n="contact.title">Envie d'échanger ?</p>
     The key points into the dictionaries data/i18n/fr.json and en.json.
     For an aria-label (text read by screen readers): data-i18n-aria="key".
   - In the JSON data (career.json, projects.json), a text is either a
     plain string (same in every language) or { "fr": "…", "en": "…" }:
     pick() returns the right one.
   - Changing the language replaces the texts (short ones "decode" with the
     scramble effect), then sends a "languagechange" event so the sections
     built by JS (Career, Projects...) can update their own texts.

   Add a language: add its code to LANGUAGES, create data/i18n/<code>.json,
   and add a button in the language switcher (index.html).
   ============================================================ */
import { loadData } from './data.js';
import { scrambleText, setText } from './effects/scramble.js';

const LANGUAGES = ['fr', 'en'];
const FALLBACK = 'fr';             // used when a translation is missing
const STORAGE_KEY = 'language';    // remembers the visitor's choice
const SCRAMBLE_MAX_LENGTH = 40;    // longer texts change directly (scrambled paragraphs are unreadable)

let current = FALLBACK;
const dictionaries = {};           // { fr: {...}, en: {...} }, filled on demand
const listeners = [];

/* ------------------------------------------------------------
   HELPERS
   ------------------------------------------------------------ */
/**
 * Language at the first visit: the one saved earlier, otherwise the
 * browser's language (French browser → fr, anything else → en).
 * @returns {string}
 */
function initialLanguage() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (LANGUAGES.includes(saved)) return saved;
    } catch {
        // Storage blocked (private mode...): not a problem, we just don't remember
    }
    const browserLanguages = navigator.languages ?? [navigator.language];
    return browserLanguages.some((code) => code?.toLowerCase().startsWith('fr')) ? 'fr' : 'en';
}

/** Reads "a.b.c" in a nested object: lookup({a:{b:{c:1}}}, "a.b.c") → 1 */
function lookup(dictionary, key) {
    return key.split('.').reduce((value, part) => value?.[part], dictionary);
}

/** Loads a language's dictionary once, then keeps it in memory. */
async function loadDictionary(language) {
    dictionaries[language] ??= await loadData(`i18n/${language}.json`);
    return dictionaries[language];
}

/* ------------------------------------------------------------
   PUBLIC
   ------------------------------------------------------------ */
/** Current language code ("fr" or "en"). */
export function getLanguage() {
    return current;
}

/**
 * Translated text for a key of the dictionaries (e.g. "contact.copy").
 * Missing in the current language → French → the key itself (easy to spot).
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
    return lookup(dictionaries[current], key) ?? lookup(dictionaries[FALLBACK], key) ?? key;
}

/**
 * Picks the right language in a data field: a plain string is returned
 * as is, { fr, en } gives the current language (French if missing).
 * @param {string|Object} value
 * @returns {string}
 */
export function pick(value) {
    if (value == null || typeof value === 'string') return value ?? '';
    return value[current] ?? value[FALLBACK] ?? '';
}

/**
 * Calls the callback after every language change (and after the first load).
 * @param {(language: string) => void} callback
 */
export function onLanguageChange(callback) {
    listeners.push(callback);
}

/**
 * Translates every [data-i18n] / [data-i18n-aria] element of the page.
 * @param {boolean} animate - short visible texts decode with the scramble effect
 */
function applyTranslations(animate) {
    document.querySelectorAll('[data-i18n]').forEach((element) => {
        const text = t(element.dataset.i18n);
        // Elements with data-text (nav labels, copy button) keep it in sync:
        // their own effects read it
        if (element.dataset.text !== undefined) element.dataset.text = text;

        if (animate && text.length <= SCRAMBLE_MAX_LENGTH) scrambleText(element, text, { duration: 500 });
        else setText(element, text);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
        element.setAttribute('aria-label', t(element.dataset.i18nAria));
    });

    // Page language: used by screen readers (pronunciation) and search engines
    document.documentElement.lang = current;
    document.title = t('meta.title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));
}

/**
 * Switches the whole site to a language.
 * @param {string} language - "fr" or "en"
 * @param {Object} [options]
 * @param {boolean} [options.animate=true]
 */
export async function setLanguage(language, { animate = true } = {}) {
    if (!LANGUAGES.includes(language)) return;
    await Promise.all([loadDictionary(language), loadDictionary(FALLBACK)]);
    current = language;
    try {
        localStorage.setItem(STORAGE_KEY, language);
    } catch {
        // Storage blocked: the choice simply won't be remembered
    }
    applyTranslations(animate);
    listeners.forEach((callback) => callback(language));
}

/**
 * First load: picks the starting language and translates the page
 * (without animation). To call (and await) before building the sections.
 */
export async function initI18n() {
    current = initialLanguage();
    await setLanguage(current, { animate: false });
}
