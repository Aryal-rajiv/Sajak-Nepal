import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { ne } from './locales/ne';

const STORAGE_KEY = 'sajag_language';
const saved = localStorage.getItem(STORAGE_KEY);
const initial = saved ?? (navigator.language.startsWith('ne') ? 'ne' : 'en');

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ne: { translation: ne } },
  lng: initial,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});
document.documentElement.lang = initial;

export function changeLanguage(language: 'en' | 'ne') {
  localStorage.setItem(STORAGE_KEY, language);
  document.documentElement.lang = language;
  void i18n.changeLanguage(language);
}

export { i18n };
