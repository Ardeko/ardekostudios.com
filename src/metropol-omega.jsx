import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { LanguageProvider } from './lib/LanguageProvider';
import ErrorBoundary from './components/ErrorBoundary';
import 'lenis/dist/lenis.css';
import './index.css';
import './metropol/metropol.css';

import Sayfa from './metropol/Sayfa';

createRoot(document.getElementById('root')).render(
  <StrictMode><ErrorBoundary><LanguageProvider>
    <MotionConfig reducedMotion="user"><Sayfa /></MotionConfig>
  </LanguageProvider></ErrorBoundary></StrictMode>,
);
