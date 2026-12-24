import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Every module may ship its own `locales/es.json` + `locales/en.json`; they are deep-merged here,
// so two modules can both add keys under e.g. `section.*`.
const files = import.meta.glob<Record<string, unknown>>('../**/locales/{es,en}.json', {
  eager: true,
  import: 'default',
});

/** The language picked here or on the landing page, else the browser's. */
function language() {
  try {
    const saved = localStorage.getItem('lang');
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // Storage blocked or missing (tests): use the browser's.
  }
  return typeof navigator !== 'undefined' && navigator.language.startsWith('en') ? 'en' : 'es';
}
const lng = language();

void i18n.use(initReactI18next).init({
  resources: { es: { translation: {} }, en: { translation: {} } },
  lng,
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
  initAsync: false,
});
for (const [path, strings] of Object.entries(files)) {
  i18n.addResourceBundle(path.endsWith('/en.json') ? 'en' : 'es', 'translation', strings, true, true);
}

i18n.on('languageChanged', (l) => {
  document.documentElement.lang = l;
  try {
    localStorage.setItem('lang', l);
  } catch {
    // Not remembered, nothing else is lost.
  }
});
if (typeof document !== 'undefined') document.documentElement.lang = lng;

export default i18n;
