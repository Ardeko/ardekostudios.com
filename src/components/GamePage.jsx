import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { chapterKeys } from '../lib/koncolos';
import LanguageSwitch from './LanguageSwitch';
import KoncolosFeature from './KoncolosFeature';

const roman = ['I', 'II', 'III', 'IV', 'V', 'VI'];

function Chapters() {
  const [index, select] = useState(0);
  const start = useRef(null);
  const reduce = useReducedMotion();
  const { t: { koncolos: k, nav } } = useLang();
  const [title, body, alt] = k.scenes[index];
  const step = by => select(n => (n + by + chapterKeys.length) % chapterKeys.length);

  return (
    <section id="zemheri" className="chapters" aria-label={k.route} onKeyDown={e => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    }}>
      <div className="valley-intro">
        <div><span className="kg-status">{k.route}</span><h2>{k.story}</h2></div>
        <p>{k.intro}</p>
      </div>
      <div className="chapter-route" role="group" aria-label={k.choose}>
        {chapterKeys.map((key, i) => (
          <button key={key} type="button" onClick={() => select(i)} aria-pressed={index === i}>
            <span>{roman[i]}</span>{k.scenes[i][0]}
          </button>
        ))}
      </div>
      <figure className="chapter-frame"
        onTouchStart={e => { start.current = e.touches[0]; }}
        onTouchEnd={e => {
          if (!start.current) return;
          const dx = e.changedTouches[0].clientX - start.current.clientX;
          const dy = e.changedTouches[0].clientY - start.current.clientY;
          if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
          start.current = null;
        }}>
        <div className="chapter-art">
          <motion.img key={index} initial={reduce ? false : { opacity: 0.45 }} animate={{ opacity: 1 }}
            width="1000" height="563" alt={alt} loading="lazy" src={`/games/koncolos/${chapterKeys[index]}.webp`} />
          <small className="kg-label">{k.still} · {k.status}</small>
        </div>
        <figcaption>
          <div aria-live="polite" aria-atomic="true">
            <h3>{roman[index]} · {title}</h3>
            <p>{body}</p>
          </div>
          <div className="chapter-switch">
            <button type="button" className="round-action" aria-label={nav.prev} onClick={() => step(-1)}><ChevronLeft size={20} /></button>
            <button type="button" className="round-action" aria-label={nav.next} onClick={() => step(1)}><ChevronRight size={20} /></button>
          </div>
        </figcaption>
      </figure>
    </section>
  );
}

export default function GamePage() {
  const { t: { koncolos: k, nav, footer } } = useLang();
  return (
    <div className="game-page">
      <header>
        <a href="/"><ArrowLeft size={17} /> <img src="/ardeko.png" alt="Ardeko Studios" width="42" height="42" />{k.back}</a>
        <LanguageSwitch />
      </header>
      <main>
        <KoncolosFeature detail />
        <Chapters />
        <figure className="diary">
          <img src="/games/koncolos/varlik.webp" loading="lazy" width="1000" height="563" alt="" />
          <small className="kg-label">{k.still}</small>
          <blockquote>{k.quote}</blockquote>
          <figcaption>{k.diary}</figcaption>
        </figure>
      </main>
      <footer>
        <a href="/#games">{nav.games} <ArrowRight size={17} /></a>
        <a href="#koncolos">{footer.toTop} <ArrowUp size={16} /></a>
      </footer>
    </div>
  );
}

