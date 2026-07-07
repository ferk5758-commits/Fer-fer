import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import { I18nManager } from 'react-native';

import ar from '@/locales/ar.json';
import fr from '@/locales/fr.json';
import en from '@/locales/en.json';

const deviceLanguage = Localization.getLocales()[0]?.languageCode ?? 'ar';
const initialLang = ['ar', 'fr', 'en'].includes(deviceLanguage) ? deviceLanguage : 'ar';

i18n.use(initReactI18next).init({
  compatibilityJSON: 'v3',
  resources: {
    ar: { translation: ar },
    fr: { translation: fr },
    en: { translation: en },
  },
  lng: initialLang,
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
});

/**
 * Applies RTL layout direction for Arabic. Note: a full RTL flip on native
 * requires an app reload (I18nManager.forceRTL + Updates.reloadAsync), which
 * we trigger from the language switcher in the profile screen.
 */
export function applyLanguageDirection(lang: string) {
  const shouldBeRTL = lang === 'ar';
  if (I18nManager.isRTL !== shouldBeRTL) {
    I18nManager.allowRTL(shouldBeRTL);
    I18nManager.forceRTL(shouldBeRTL);
    return true; // caller should trigger a reload
  }
  return false;
}

export default i18n;
