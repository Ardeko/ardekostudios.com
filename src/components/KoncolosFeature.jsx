import { useRef, useState } from 'react';
import { ArrowUpRight, Flashlight, Play, UsersRound, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLenis } from 'lenis/react';
import { useLang } from '../lib/i18n';
import Atmosphere from './Atmosphere';
import './Koncolos.css';

function Footage({ text }) {
  const dialog = useRef(null);
  const lenis = useLenis();
  const [play, setPlay] = useState(false);

  return (
    <>
      <button type="button" className="kg-play" aria-haspopup="dialog"
        onClick={() => { dialog.current.showModal(); lenis?.stop(); setPlay(true); }}>
        <span><Play fill="currentColor" size={14} /></span>{text.clip}
      </button>
      <dialog className="film" aria-label={text.inEngine} data-lenis-prevent ref={dialog}
        onClose={() => { lenis?.start(); setPlay(false); }}
        onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
        <div className="film-panel">
          <div><strong>{text.inEngine}</strong>
            <button type="button" className="round-action" aria-label={text.close} onClick={() => dialog.current.close()}>
              <X size={18} />
            </button>
          </div>
          {play && <video src="/games/koncolos/zemheri.mp4" autoPlay muted playsInline controls
            poster="/games/koncolos/koy.webp" aria-label={text.clipInfo} aria-describedby="film-description" />}
          <p>{text.clipInfo}</p>
          <span id="film-description" className="sr-only">{text.clipDescription}</span>
        </div>
      </dialog>
    </>
  );
}

export default function KoncolosFeature({ detail = false }) {
  const { t: { koncolos: k } } = useLang();
  const reduce = useReducedMotion();
  const [light, setLight] = useState(false);
  const beam = useRef(null);
  const aim = (e) => {
    if (!light || !beam.current || e.target.closest('a, button, dialog')) return;
    const box = beam.current.getBoundingClientRect();
    beam.current.style.setProperty('--beam-x', (e.clientX - box.left) + 'px');
    beam.current.style.setProperty('--beam-y', (e.clientY - box.top) + 'px');
  };
  const Heading = detail ? 'h1' : 'h3';
  return (
    <section className={`kg ${detail ? 'kg-full' : 'kg-feature'}`} id="koncolos" aria-label="Koncolos"
      onPointerMove={light && !reduce ? aim : undefined} onPointerDown={light ? aim : undefined}>
      <div className="kg-backdrop">
        <img src="/games/koncolos/encounter.webp"
          srcSet="/games/koncolos/encounter.webp 1000w, /games/koncolos/encounter-hd.webp 1672w"
          sizes={detail ? '(max-width: 700px) max(100vw, 107svh), max(100vw, 169vh)' : '(min-width: 1024px) 85vw, 100vw'}
          alt={k.alt} width="1000" height="563"
          loading={detail ? 'eager' : 'lazy'} fetchPriority={detail ? 'high' : 'auto'} />
        <span className="kg-fog" />
        {detail && <div ref={beam} className="kg-beam" data-active={light} />}
        <Atmosphere snow />
      </div>
      <small className="kg-label">{k.artwork}</small>
      {detail && (
        <button className="kg-torch" type="button" aria-pressed={light}
          onClick={() => {
            beam.current.style.removeProperty('--beam-x');
            beam.current.style.removeProperty('--beam-y');
            setLight(!light);
          }}>
          <Flashlight size={16} /> {k.torch}
        </button>
      )}
      <motion.div className="kg-content"
        initial={detail || reduce ? false : { opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }} transition={{ duration: 0.8 }}>
        <div className="kg-status"><i />{k.status}</div>
        <Heading>KONCOLOS</Heading>
        <div className="kg-meta"><UsersRound size={15} /> {k.party} <b /> {k.genre}</div>
        <p>{detail ? k.description : k.tagline}</p>
        <div className="kg-links">
          <a className="kg-explore relative shine" href={detail ? '#zemheri' : '/koncolos/'}>
            {detail ? k.route : k.explore}<ArrowUpRight size={17} />
          </a>
          <Footage text={k} />
        </div>
      </motion.div>
    </section>
  );
}
