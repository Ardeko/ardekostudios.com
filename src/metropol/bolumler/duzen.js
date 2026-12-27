import Lenis from 'lenis';
import { hafizaKur } from '../hafiza';
import { sesKur } from '../ses';
import { akisKur } from './akis';
import { emayeKur } from './plaka';
import { kurguKur } from './kurgu';
import { sahneKur } from './sahneler';

// Bağlantıyla gelinince yapışkan bölümün en okunaklı anı, yolunun oranı olarak. Ötekiler üst kenarından başlar.
const VARIS = { apartman: 0.2, ekip: 1.1 };
const EGRI = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Sayfanın parçalarını kurar ve birbirine bağlar. Kurucular yan etkisizdir; iş `bagla` ile başlar. */
export function duzenKur() {
  const azalt = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dusuk = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900 || (navigator.deviceMemory ?? 8) < 4;
  const hafiza = hafizaKur();
  const ses = sesKur();
  const akis = akisKur();
  const sahne = sahneKur({ azalt, dusuk, ses });
  const emaye = emayeKur({ azalt, ses });
  const kurgu = kurguKur({ emaye, hafiza, sahne, ses });
  sahne.dinle(kurgu.yenile);
  let lenis = null;
  let kok = null;
  let gezi = 0;

  function kaydir(y, sure = 0) {
    const hedef = Math.max(0, Math.round(y));
    // Uzun yolculukta altyazılar art arda çakmasın.
    clearTimeout(gezi);
    kok.toggleAttribute('data-gezi', true);
    gezi = setTimeout(() => kok?.removeAttribute('data-gezi'), sure * 1000 + 250);
    if (lenis) lenis.scrollTo(hedef, sure ? { duration: sure, easing: EGRI, force: true } : { immediate: true, force: true });
    else window.scrollTo({ top: hedef, behavior: 'instant' });
  }

  function yeri(id) {
    const b = akis.o.yer(id);
    return b && b.ust + b.yol * (VARIS[id] ?? 0);
  }

  function git(id, sure = 0) {
    if (akis.o.yer(id)) kaydir(yeri(id), azalt ? 0 : sure);
    document.getElementById(id)?.focus({ preventScroll: true });
  }

  return {
    azalt, ses, sahne, emaye, git,

    /** Kapanıştan açılışa: uzun kaydırma yerine karanlıkta geçilir. */
    basaDon() {
      const perde = document.createElement('div');
      perde.className = 'mo-perde-gecis';
      kok.append(perde);
      const sure = azalt ? 1 : 700;
      perde.animate([{ opacity: 0 }, { opacity: 1 }], { duration: sure, fill: 'forwards' }).finished.then(() => {
        kaydir(0);
        document.getElementById('giris').focus({ preventScroll: true });
        return perde.animate([{ opacity: 1 }, { opacity: 0 }], { duration: sure * 2, delay: 200, fill: 'both' }).finished;
      }).then(() => perde.remove(), () => perde.remove());
    },

    /** Pencere açıkken sayfa kaymaz. */
    kilit() {
      lenis?.stop();
      document.documentElement.style.overflow = 'hidden';
      return () => {
        lenis?.start();
        document.documentElement.style.overflow = '';
      };
    },

    bagla(el) {
      kok = el;
      const kurguBirak = kurgu.bagla(el);
      const sahneBirak = sahne.bagla(el);
      const sesBirak = ses.bagla();
      const haller = () => { el.dataset.hal = hafiza.al('kapanis') ? 'b' : 'a'; };
      haller();
      const bellekBirak = hafiza.dinle(haller);
      const akisBirak = akis.dinle(kurgu.kare);

      const olc = () => {
        akis.olc(el);
        sahne.olc();
      };
      olc();
      const gozcu = new ResizeObserver(olc);
      gozcu.observe(el.querySelector('main'));
      window.addEventListener('resize', olc);
      document.fonts.ready.then(() => { if (kok) olc(); });

      const yay = () => akis.yay(lenis ? lenis.scroll : window.scrollY);
      if (azalt) window.addEventListener('scroll', yay, { passive: true });
      else {
        lenis = new Lenis({ autoRaf: true, lerp: 0.1, wheelMultiplier: 1, anchors: false });
        lenis.on('scroll', yay);
      }

      const odak = (e) => {
        const id = kurgu.yeri(e.target);
        if (id) kaydir(yeri(id), azalt ? 0 : 0.6);
      };
      el.addEventListener('focusin', odak);
      const capa = () => {
        const id = window.location.hash.slice(1);
        if (id && document.getElementById(id)) git(id);
      };
      capa();
      window.addEventListener('hashchange', capa);

      return () => {
        clearTimeout(gezi);
        window.removeEventListener('resize', olc);
        window.removeEventListener('scroll', yay);
        window.removeEventListener('hashchange', capa);
        el.removeEventListener('focusin', odak);
        gozcu.disconnect();
        lenis?.destroy();
        lenis = null;
        akisBirak();
        kurguBirak();
        bellekBirak();
        sesBirak();
        sahneBirak();
        kok = null;
      };
    },
  };
}
