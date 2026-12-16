import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Every module may ship its own `locales/es.json` + `locales/en.json`; they are merged here.
const files = import.meta.glob<Record<string, unknown>>('../**/locales/{es,en}.json', {
  eager: true,
  import: 'default',
});
const resources: Record<'es' | 'en', { translation: Record<string, unknown> }> = {
  es: { translation: {} },
  en: { translation: {} },
};
for (const [path, strings] of Object.entries(files)) {
  const lang = path.endsWith('/en.json') ? 'en' : 'es';
  Object.assign(resources[lang].translation, strings);
}

const lng = typeof navigator !== 'undefined' && navigator.language.startsWith('en') ? 'en' : 'es';

void i18n.use(initReactI18next).init({
  resources,
  lng,
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
});

export default i18n;
