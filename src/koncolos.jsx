import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { LanguageProvider } from './lib/LanguageProvider';
import ErrorBoundary from './components/ErrorBoundary';
import SmoothScroll from './components/SmoothScroll';
import 'lenis/dist/lenis.css';
import './index.css';
import './components/Hero.css';
import './chapters.css';

import GamePage from './components/GamePage';

createRoot(document.getElementById('root')).render(
  <StrictMode><ErrorBoundary><LanguageProvider>
    <MotionConfig reducedMotion="user"><SmoothScroll><GamePage /></SmoothScroll></MotionConfig>
  </LanguageProvider></ErrorBoundary></StrictMode>,
);
