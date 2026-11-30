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

   - Each language also has its own address (?lang=fr / ?lang=en), so search
     engines can index both versions and a shared link keeps its language.
     The page's official address (<link rel="canonical">) follows it.

   Add a language: add its code to LANGUAGES, create data/i18n/<code>.json,
   add a button in the language switcher and a <link rel="alternate"
   hreflang> line (index.html), and its address in sitemap.xml.
   ============================================================ */
import { loadData } from './data.js';
import { scrambleText, setText } from './effects/scramble.js';

const LANGUAGES = ['fr', 'en'];
const FALLBACK = 'fr';             // used when a translation is missing
const STORAGE_KEY = 'language';    // remembers the visitor's choice
const SCRAMBLE_MAX_LENGTH = 40;    // longer texts change directly (scrambled paragraphs are unreadable)
const URL_PARAM = 'lang';          // ?lang=en in the address

let current = FALLBACK;
const dictionaries = {};           // { fr: {...}, en: {...} }, filled on demand
const listeners = [];

/* ------------------------------------------------------------
   HELPERS
   ------------------------------------------------------------ */
/** Language written in the address (?lang=en), or null if there is none / it's unknown. */
function languageFromUrl() {
    const language = new URLSearchParams(window.location.search).get(URL_PARAM);
    return LANGUAGES.includes(language) ? language : null;
}

/**
 * Starting language, in this order: the address (?lang=en), the one saved
 * at an earlier visit, otherwise the browser's language (French browser → fr,
 * anything else → en).
 * @returns {string}
 */
function initialLanguage() {
    const fromUrl = languageFromUrl();
    if (fromUrl) return fromUrl;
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
 * Keeps the address and the official address (canonical) in sync with the language.
 * - updateAddress: writes ?lang=xx in the address bar (after a click on FR / EN),
 *   without reloading and without adding a "Back" step.
 * - canonical: the site's base address (taken from the og:url tag in index.html)
 *   + ?lang=xx when the address has one. A plain visit of the base address keeps
 *   the base address, so search engines see 3 distinct pages: /, ?lang=fr, ?lang=en.
 * @param {string} language
 * @param {boolean} updateAddress
 */
function syncAddress(language, updateAddress) {
    const url = new URL(window.location.href);
    if (updateAddress) {
        url.searchParams.set(URL_PARAM, language);
        history.replaceState(null, '', url);
    }

    const base = document.querySelector('meta[property="og:url"]')?.content;
    if (!base) return;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.append(canonical);
    }
    const urlLanguage = languageFromUrl();
    canonical.href = urlLanguage ? `${base}?${URL_PARAM}=${urlLanguage}` : base;
}

/**
 * Switches the whole site to a language.
 * @param {string} language - "fr" or "en"
 * @param {Object} [options]
 * @param {boolean} [options.animate=true]
 * @param {boolean} [options.updateAddress=true] - write ?lang=xx in the address bar
 */
export async function setLanguage(language, { animate = true, updateAddress = true } = {}) {
    if (!LANGUAGES.includes(language)) return;
    await Promise.all([loadDictionary(language), loadDictionary(FALLBACK)]);
    current = language;
    try {
        localStorage.setItem(STORAGE_KEY, language);
    } catch {
        // Storage blocked: the choice simply won't be remembered
    }
    applyTranslations(animate);
    syncAddress(language, updateAddress);
    listeners.forEach((callback) => callback(language));
}

/**
 * First load: picks the starting language and translates the page
 * (without animation). To call (and await) before building the sections.
 * The address is left as typed (no ?lang=xx added to a plain visit).
 */
export async function initI18n() {
    current = initialLanguage();
    await setLanguage(current, { animate: false, updateAddress: false });
}
