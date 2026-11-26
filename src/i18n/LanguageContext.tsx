import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getLocale, TRANSLATIONS, type Language, type TranslationDict } from './translations';

const STORAGE_LANGUAGE = 'opentv_language_v1';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  locale: string;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function detectInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_LANGUAGE);
    if (saved === 'tr' || saved === 'en' || saved === 'de') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'tr';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(detectInitialLanguage);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_LANGUAGE, next);
    } catch {
      // ignore storage errors
    }
  };

  const t = TRANSLATIONS[lang];
  const locale = getLocale(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.documentTitle;
  }, [lang, t.documentTitle]);

  const value = useMemo(
    () => ({ lang, setLang, locale, t }),
    [lang, locale, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useI18n must be used within LanguageProvider');
  }
  return ctx;
}
