import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Every module may ship its own `locales/es.json` + `locales/en.json`; they are deep-merged here,
// so two modules can both add keys under e.g. `section.*`.
const files = import.meta.glob<Record<string, unknown>>('../**/locales/{es,en}.json', {
  eager: true,
  import: 'default',
});

const lng = typeof navigator !== 'undefined' && navigator.language.startsWith('en') ? 'en' : 'es';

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

export default i18n;
