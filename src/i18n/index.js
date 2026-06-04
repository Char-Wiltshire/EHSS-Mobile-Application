// ============================================================
// src/i18n/index.js
// LanguageProvider + useLanguage hook. The provider persists the
// active language in AsyncStorage and exposes a `t(key)` lookup
// that resolves against translations.js.
//
// Re-exports LANGUAGES + t for places that want them directly.
// ============================================================

import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LANGUAGES, t } from './translations';

const STORAGE_KEY = 'app_language';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(LANGUAGES.ENGLISH);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (saved && Object.values(LANGUAGES).includes(saved)) {
          setLanguage(saved);
        }
      } catch (err) {
        console.error('[i18n] failed to load saved language:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const changeLanguage = async (next) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, next);
      setLanguage(next);
    } catch (err) {
      console.error('[i18n] failed to save language:', err);
    }
  };

  const translate = (key) => t(key, language);

  return (
    <LanguageContext.Provider
      value={{ language, changeLanguage, t: translate, loading }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

export { LANGUAGES, t };
