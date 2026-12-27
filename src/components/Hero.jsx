import { flushSync } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useIntroOpened } from '../lib/intro';
import { createStorm, whileVisible } from '../lib/storm';
import { PROJECT_LINKS } from '../lib/projects';
import glass from '../lib/metropol-glass.webp';
import Atmosphere from './Atmosphere';
import './Hero.css';

const EASE = [0.16, 1, 0.3, 1];
const SIZES = '(max-width: 700px) max(100vw, 88svh), max(100vw - 224px, 178vh)';
const srcSet = (image) => `${image}.webp 1000w, ${image}-hd.webp 1672w`;
// `text` olan yapımlar geliştiriliyor; durumu ve görsel açıklaması kendi metninden gelir.
const FEATURES = [
  { id: 'metropol', name: 'METROPOL: OMEGA', image: '/games/metropol-omega/kapak', href: PROJECT_LINKS.metropol.promo, text: 'metropol' },
  { id: 'koncolos', name: 'Koncolos', image: '/games/koncolos/ayazli', href: '/koncolos/', text: 'koncolos' },
  { id: 'rey', name: 'Legend of Rey', image: '/games/showcase/rey', href: '#game-lore', lang: 'en' },
  { id: 'torpidodan', name: 'Torpidodan', image: '/games/showcase/torpidodan', href: '#game-torpidodan' },
];

const WORDS = [
  'BOLD GAMES', 'CYBER PLAY', 'CO-OP HORROR', 'PIXEL WORLDS',
  'ARCADE RUSH', 'WEB APPS', 'DARK FANTASY', 'CREATIVE CODE',
];

function KineticWord({ active }) {
  const box = useRef(null);
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active || reduce) return;
    let timer;
    let inView = false;
    const sync = () => {
      clearInterval(timer);
      if (inView && !document.hidden) {
        timer = setInterval(() => setIndex(i => (i + 1) % WORDS.length), 3300);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(box.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [active, reduce]);

  return (
    <div ref={box} className="kinetic">
      <div lang="en" aria-hidden="true">
        WE CRAFT
        <span className="kinetic-slot">
          <AnimatePresence initial={false}>
            <motion.span key={index} initial="enter" animate="show" exit="leave">
              {[...WORDS[index]].map((ch, i) => (
                <motion.span key={i}
                  variants={{
                    enter: { y: '45%', opacity: 0 },
                    show: { y: 0, opacity: 1, transition: { duration: 0.55, delay: i * 0.028 + 0.1, ease: EASE } },
                    leave: { y: '-45%', opacity: 0, transition: { duration: 0.2, delay: i * 0.014 } },
                  }}
                >{ch === ' ' ? ' ' : ch}</motion.span>
              ))}
              <i className="adk-caret" />
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
}

/* Aynı çizimin iki hali üst üste: altta karanlık sahanlık, üstte şimşekli olan. Boşta pencerede
   yalnız koyu bir siluet seçilir (cam katmanı); şimşek çakınca üst katman açılır ve ne olduğu görünür. */
function Landing({ opened, alt }) {
  const lit = useRef(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!opened || reduce) return undefined;
    const scene = lit.current.closest('.showcase');
    const storm = createStorm({ layers: () => [lit.current], every: 8000 });
    const release = whileVisible(scene, () => storm.start(950), storm.stop, { threshold: 0.35 });
    // Pencere sağda: imleç metinden sahneye geçince ya da sahneye dokununca bir kez çakar.
    let over = false;
    const inScene = (e) => {
      const box = lit.current.getBoundingClientRect();
      return e.clientX > box.left + box.width * 0.44 && e.clientY > 64
        && e.clientY < box.top + box.height * 0.72 && !e.target.closest('a, button');
    };
    const move = (e) => {
      if (e.pointerType === 'touch') return;
      const now = inScene(e);
      if (now && !over) storm.strike();
      over = now;
    };
    const tap = (e) => { if (e.pointerType === 'touch' && inScene(e)) storm.strike(); };
    scene.addEventListener('pointermove', move, { passive: true });
    scene.addEventListener('pointerup', tap);
    return () => {
      release();
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerup', tap);
    };
  }, [opened, reduce]);

  const cover = '/games/metropol-omega/kapak';
  return (
    <div className="landing">
      <img src={`${cover}-karanlik.webp`} srcSet={srcSet(`${cover}-karanlik`)} sizes={SIZES} alt={alt} fetchPriority="high" />
      <img className="landing-glass" src={glass} alt="" />
      <img ref={lit} className="landing-lit" src={`${cover}.webp`} srcSet={srcSet(cover)} sizes={SIZES} alt="" />
    </div>
  );
}

export default function Hero({ resetFilter }) {
  const { t } = useLang();
  const opened = useIntroOpened();
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const [index, setIndex] = useState(0);
  const current = FEATURES[index];
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '15%']);
  const step = (by) => setIndex((n) => (n + by + FEATURES.length) % FEATURES.length);

  return (
    <section id="home" ref={ref} className="showcase adk-vh-screen" data-slide={current.id} aria-label="Ardeko Studios">
      <motion.div className="showcase-stage" style={reduce ? undefined : { y }}>
        <AnimatePresence initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.55 }}
          >
            {current.id === 'metropol' ? <Landing opened={opened} alt={t.metropol.heroAlt} /> : (
              <img src={current.image + '.webp'} srcSet={srcSet(current.image)} sizes={SIZES}
                alt={current.id === 'koncolos' ? t.koncolos.variant : current.name} fetchPriority="high" />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <Atmosphere />
      <div className={`studio-intro ${opened ? 'is-open' : ''}`}>
        <h1 lang="en" aria-label="Ardeko Studios">
          <span>ARDEKO</span>
          <span>STUDIOS</span>
        </h1>
        <KineticWord active={opened} />
        <p>{t.hero.desc}</p>
        <div className="studio-actions">
          <a href={current.href} onClick={() => { if (current.href.startsWith('#')) flushSync(resetFilter); }} data-cursor="soft" className="studio-button lg-primary shine">
            <span lang={current.lang || 'tr'}>{current.name}</span> <ArrowUpRight size={18} />
          </a>
          <a href="#games" data-cursor="ring" className="studio-button lg shine">
            {t.hero.primary} <ArrowDown size={16} />
          </a>
        </div>
      </div>
      <div className="showcase-controls" role="group" aria-label={t.hero.featured}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        <div className="showcase-strip">
          {FEATURES.map(({ name, image }, i) => (
            <button key={name} type="button" aria-label={name} aria-pressed={index === i}
              onClick={() => setIndex(i)} data-cursor="ring">
              <img src={image + '-thumb.webp'} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <div className="showcase-info" aria-live="polite" aria-atomic="true">
          <strong>{current.name}</strong>
          <span>{current.text ? t[current.text].status : t.games.statusLive.replace('● ', '')} · {t.hero.art}</span>
        </div>
        <div className="showcase-count" aria-hidden="true">
          0{index + 1} <span><i style={{ transform: `translateX(${index * 100}%)` }} /></span> 0{FEATURES.length}
        </div>
        <button className="round-action" type="button" onClick={() => step(-1)} aria-label={t.nav.prev}>
          <ChevronLeft size={19} />
        </button>
        <button className="round-action" type="button" onClick={() => step(1)} aria-label={t.nav.next}>
          <ChevronRight size={19} />
        </button>
      </div>
    </section>
  );
}
