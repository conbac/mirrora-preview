/* MIRRORA localization helper — Vietnamese and English interface dictionaries. */
(function (global) {
  'use strict';

  const SUPPORTED = ['vi', 'en'];
  const DEFAULT_LOCALE = 'vi';
  let activeLocale = DEFAULT_LOCALE;
  let dictionaries = Object.create(null);

  function normalizeLocale(value) {
    const short = String(value || '').toLowerCase().split(/[-_]/)[0];
    return SUPPORTED.includes(short) ? short : DEFAULT_LOCALE;
  }

  function t(key, fallback) {
    const active = dictionaries[activeLocale] || {};
    const base = dictionaries[DEFAULT_LOCALE] || {};
    if (Object.prototype.hasOwnProperty.call(active, key)) return active[key];
    if (Object.prototype.hasOwnProperty.call(base, key)) return base[key];
    return fallback == null ? key : fallback;
  }

  async function load(locale) {
    const next = normalizeLocale(locale);
    if (!dictionaries[next]) {
      const response = await fetch('./locales/' + next + '.json');
      if (!response.ok) throw new Error('Unable to load locale: ' + next);
      dictionaries[next] = await response.json();
    }
    if (!dictionaries[DEFAULT_LOCALE] && next !== DEFAULT_LOCALE) {
      const response = await fetch('./locales/' + DEFAULT_LOCALE + '.json');
      if (!response.ok) throw new Error('Unable to load default locale: ' + DEFAULT_LOCALE);
      dictionaries[DEFAULT_LOCALE] = await response.json();
    }
    activeLocale = next;
    return next;
  }

  function apply(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach(function (node) {
      node.textContent = t(node.getAttribute('data-i18n'));
    });
    scope.querySelectorAll('[data-i18n-placeholder]').forEach(function (node) {
      node.setAttribute('placeholder', t(node.getAttribute('data-i18n-placeholder')));
    });
    scope.querySelectorAll('[data-i18n-title]').forEach(function (node) {
      node.setAttribute('title', t(node.getAttribute('data-i18n-title')));
    });
    scope.querySelectorAll('[data-i18n-aria-label]').forEach(function (node) {
      node.setAttribute('aria-label', t(node.getAttribute('data-i18n-aria-label')));
    });
    scope.querySelectorAll('[data-i18n-content]').forEach(function (node) {
      node.setAttribute('content', t(node.getAttribute('data-i18n-content')));
    });
    document.documentElement.lang = activeLocale === 'en' ? 'en' : 'vi';
  }

  function getSavedLocale() {
    try { return normalizeLocale(localStorage.getItem('mirrora_locale')); }
    catch (error) { return DEFAULT_LOCALE; }
  }

  async function setLocale(locale, options) {
    const next = await load(locale);
    const opts = options || {};
    if (opts.persist !== false) {
      try { localStorage.setItem('mirrora_locale', next); } catch (error) {}
    }
    if (opts.apply !== false && typeof document !== 'undefined') apply(opts.root);
    global.dispatchEvent(new CustomEvent('mirrora:localechange', { detail: { locale: next } }));
    return next;
  }

  global.MIRRORA_I18N = Object.freeze({
    supportedLocales: SUPPORTED.slice(),
    defaultLocale: DEFAULT_LOCALE,
    t: t,
    load: load,
    apply: apply,
    setLocale: setLocale,
    getLocale: function () { return activeLocale; },
    getSavedLocale: getSavedLocale
  });
})(window);
