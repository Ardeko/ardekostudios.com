import { createContext, useContext } from 'react';

export const LanguageContext = createContext(null);

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang, LanguageProvider içinde kullanılmalı');
  return ctx;
}
