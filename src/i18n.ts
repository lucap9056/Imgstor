import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "locales/en.json";
import zh from "locales/zh.json";
import { initReactI18next } from "react-i18next";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: "en",
    debug: false,
    interpolation: {
      escapeValue: false,
    },
    resources: {
      en: { translation: en },
      zh: { translation: zh },
    },
  });

export default i18n;
