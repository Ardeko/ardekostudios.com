import { useEffect, useMemo, useState } from 'react';
import { CONTENT, LANGS } from './i18n-content';

import { LanguageContext } from './i18n';

const STORAGE_KEY = 'ardeko-lang';

function detectInitialLang() {
  if (typeof window === 'undefined') return 'tr';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && LANGS.includes(stored)) return stored;
  } catch {
    // localStorage kapalı olabilir (gizli sekme vb.) — sessizce varsayılana düş
  }
  return 'tr';
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang);

  const setLang = (next) => {
    if (!LANGS.includes(next)) return;
    setLangState(next);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    const detail = window.location.pathname.startsWith('/koncolos');
    const title = document.querySelector('meta[property="og:title"]');
    const description = document.querySelector('meta[name="description"]');
    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (title) document.title = lang === 'tr' ? title.content : detail
      ? 'Koncolos — Co-op Psychological Horror | Ardeko Studios'
      : 'Ardeko Studios — Independent Game and Software Studio';
    if (description && ogDescription) description.content = lang === 'tr'
      ? ogDescription.content
      : detail ? CONTENT.en.koncolos.description : CONTENT.en.hero.desc;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // sessizce yut — dil tercihi bu oturumda state olarak zaten yaşıyor
    }
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t: CONTENT[lang] }), [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
