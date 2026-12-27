import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, Play, X } from 'lucide-react';
import { useLenis } from 'lenis/react';
import { useLang } from '../lib/i18n';
import { PROJECT_LINKS } from '../lib/projects';
import { createBlackout } from '../lib/blackout';
import { createStorm, whileVisible } from '../lib/storm';
import './Koncolos.css';
import './MetropolFeature.css';

const ROOT = '/games/metropol-omega/';
const PAGE = PROJECT_LINKS.metropol.promo;
const CLIPS = ['sokak', 'daire'];

/** Aynı kameradan çekilmiş kıyı karelerinden biri; telefonda dikey kesiti iner. */
function Plate({ name, ...rest }) {
  return (
    <picture>
      <source media="(max-width: 700px)" srcSet={`${ROOT}sahil/m-${name}.webp`} />
      <img src={`${ROOT}sahil/g-${name}.webp`} alt="" width="2560" height="1440" loading="lazy" {...rest} />
    </picture>
  );
}

function Frame({ kind, href, title, source, onClick, children, ...rest }) {
  const Tag = href ? 'a' : 'button';
  return (
    <Tag className={`mf-frame mf-${kind}`} href={href} type={href ? undefined : 'button'} onClick={onClick} data-cursor="ring" {...rest}>
      <span className="mf-shot">{children}</span>
      <span className="mf-caption">
        <strong>{title}{href ? <ArrowUpRight size={14} aria-hidden="true" /> : null}</strong>
        <small>{source}</small>
      </span>
    </Tag>
  );
}

function ClipFrame({ m, onOpen }) {
  const video = useRef(null);
  const reduce = useReducedMotion();
  // Dokunmatikte üzerine gelme yok; 1,6 MB'lık klip ancak izlemek istenince iner.
  const play = () => {
    if (!reduce && window.matchMedia('(hover: hover)').matches) video.current.play().catch(() => {});
  };
  const rest = () => video.current.pause();
  return (
    <Frame kind="clip" title={m.clips.sokak[0]} source={m.build} onClick={() => { rest(); onOpen('sokak'); }}
      aria-haspopup="dialog" onPointerEnter={play} onPointerLeave={rest} onFocus={play} onBlur={rest}>
      <img src={`${ROOT}klip-sokak.webp`} alt={m.watch} width="1280" height="720" loading="lazy" />
      <video ref={video} src={`${ROOT}klip-sokak.mp4`} preload="none" muted loop playsInline tabIndex={-1} aria-hidden="true" />
      <i aria-hidden="true"><Play size={15} fill="currentColor" /></i>
    </Frame>
  );
}

function Footage({ dialog, clip, select, m }) {
  const lenis = useLenis();
  return (
    <dialog className="film" ref={dialog} aria-label={m.watch} data-lenis-prevent
      onClose={() => { lenis?.start(); select(null); }}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="film-panel">
        <div>
          <strong>{m.watch}</strong>
          <button type="button" className="round-action" aria-label={m.close} onClick={() => dialog.current.close()}>
            <X size={18} />
          </button>
        </div>
        {clip && (
          <video key={clip} src={`${ROOT}klip-${clip}.mp4`} poster={`${ROOT}klip-${clip}.webp`}
            autoPlay muted playsInline controls aria-label={m.clips[clip][1]}
            onEnded={() => select(CLIPS[(CLIPS.indexOf(clip) + 1) % CLIPS.length])} />
        )}
        <div className="mf-choose" role="group" aria-label={m.choose}>
          {CLIPS.map((id) => (
            <button key={id} type="button" aria-pressed={clip === id} onClick={() => select(id)}>{m.clips[id][0]}</button>
          ))}
        </div>
        <p>{m.clipInfo}</p>
      </div>
    </dialog>
  );
}

export default function MetropolFeature() {
  const { t: { metropol: m } } = useLang();
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const root = useRef(null);
  const city = useRef(null);
  const canvas = useRef(null);
  const bolt = useRef(null);
  const lamp = useRef(null);
  const sky = useRef(null);
  const horizon = useRef(null);
  const dialog = useRef(null);
  const blackout = useRef(null);
  const dawn = useRef(null);
  // Gökteki kütle: 'hidden' → ilk şimşekte 'shown'. Işıklar şimşekten önce sönmeye başlarsa 'rising'.
  const [mass, setMass] = useState('hidden');
  const [clip, setClip] = useState(null);

  // Işıklar, ufuk çizgisi ekranın alt dörtte birinden üst dörtte birine çıkarken söner.
  const { scrollYProgress: dusk } = useScroll({ target: horizon, offset: ['start 76%', 'start 27%'] });
  const { scrollYProgress: pass } = useScroll({ target: root, offset: ['start end', 'end start'] });
  const drift = useTransform(pass, [0, 1], ['-3%', '3%']);
  useMotionValueEvent(dusk, 'change', (v) => { if (!reduce) blackout.current?.set(v); });

  useEffect(() => {
    const plate = city.current;
    let gone = false;
    let base = '';
    const build = async () => {
      // Telefon yan çevrilince öteki kesit iner; harita da ona göre yeniden okunur.
      const next = plate.currentSrc.split('-acik')[0];
      if (!next || next === base) return;
      base = next;
      try {
        const { suUst } = await fetch(`${ROOT}sahil/plaka.json`).then((r) => r.json());
        const made = await createBlackout(canvas.current, {
          base, water: suUst,
          onStep: (level) => {
            root.current?.toggleAttribute('data-dark', level > 0);
            if (level > 2) dawn.current?.();
          },
        });
        if (gone || base !== next) { made.dispose(); return; }
        blackout.current?.dispose();
        blackout.current = made;
        root.current.style.setProperty('--water', suUst);
        // Hareket istemeyen ziyaretçi kesintinin ortasını tek kare olarak görür.
        made.set(reduce ? 0.55 : dusk.get(), true);
      } catch {
        base = ''; // Kare inmediyse şehir ışıklı kalır; bölümün kalanı çalışır.
      }
    };
    plate.addEventListener('load', build);
    if (plate.complete) build();
    return () => {
      gone = true;
      plate.removeEventListener('load', build);
      blackout.current?.dispose();
      blackout.current = null;
    };
  }, [reduce, dusk]);

  useEffect(() => {
    if (reduce) return undefined;
    const section = root.current;
    // İlk çakma gökteki kütleyi ortaya çıkarır; örten kare en parlak anda, görünmeden kalkar.
    const storm = createStorm({
      layers: () => [bolt.current, lamp.current],
      every: 11000,
      onStrike: () => setTimeout(() => setMass('shown'), 60),
    });
    // Kesinti önce başladıysa ve şimşek için erkense kütle karanlıkla birlikte yavaşça belirir.
    dawn.current = () => {
      dawn.current = null;
      if (!storm.strike()) setMass((now) => (now === 'hidden' ? 'rising' : now));
    };
    const release = whileVisible(sky.current, () => storm.start(500), storm.stop, { threshold: 0.8 });
    const tap = (e) => { if (!e.target.closest('a, button, dialog')) storm.strike(); };
    section.addEventListener('click', tap);
    return () => { dawn.current = null; release(); section.removeEventListener('click', tap); };
  }, [reduce]);

  const watch = (id) => {
    setClip(id);
    dialog.current.showModal();
    lenis?.stop();
  };

  return (
    <section className="mf" id="metropol" aria-labelledby="metropol-ad" ref={root}>
      <div className="mf-scene">
        <motion.div className="mf-plate" style={reduce ? undefined : { y: drift }}>
          <Plate name="acik" ref={city} alt={m.cityAlt} />
          {mass !== 'shown' && !reduce && (
            <Plate name="cisimsiz" className={`mf-empty ${mass}`} onTransitionEnd={() => setMass('shown')} />
          )}
          <canvas ref={canvas} aria-hidden="true" />
          {!reduce && <Plate name="simsek" ref={bolt} className="mf-bolt" />}
          <i ref={sky} className="mf-sky" />
          <i ref={horizon} className="mf-horizon" />
        </motion.div>
      </div>
      <small className="mf-label">{m.inEngine}</small>
      <div className="mf-body">
        <div className="mf-copy">
          <h3 id="metropol-ad"><img src={`${ROOT}marka.svg`} alt="METROPOL: OMEGA" width="591" height="169" /></h3>
          <p>{m.text}</p>
          <ul>{m.credits.map(([text, lang]) => <li key={text} lang={lang}>{text}</li>)}</ul>
          <div className="mf-actions">
            <a className="studio-button lg-primary shine" href={PAGE} data-cursor="soft">
              {m.page} <ArrowUpRight size={18} />
            </a>
            <button className="studio-button lg shine" type="button" aria-haspopup="dialog" onClick={() => watch('sokak')} data-cursor="ring">
              {m.watch} <Play size={15} fill="currentColor" />
            </button>
          </div>
        </div>
        <div className="mf-strip">
          <Frame kind="landing" href={`${PAGE}#ekip`} title={m.frames.landing[0]} source={m.artwork}>
            <img src={`${ROOT}kapak-karanlik.webp`} alt={m.frames.landing[1]} width="1000" height="563" loading="lazy" />
            <img ref={lamp} className="mf-bolt" src={`${ROOT}kapak.webp`} alt="" width="1000" height="563" loading="lazy" />
          </Frame>
          <Frame kind="door" href={`${PAGE}#apartman`} title={m.frames.door[0]} source={m.inEngine}>
            <img src={`${ROOT}kapi-17.webp`} alt={m.frames.door[1]} width="1600" height="900" loading="lazy" />
          </Frame>
          <ClipFrame m={m} onOpen={watch} />
        </div>
      </div>
      <Footage dialog={dialog} clip={clip} select={setClip} m={m} />
    </section>
  );
}
