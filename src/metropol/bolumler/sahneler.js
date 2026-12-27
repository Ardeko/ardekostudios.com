import { yaz } from './arac';
import { sahilKur } from './sahne-sahil';
import { binaKur } from './sahne-bina';

const ILK_SIMSEK = 1800; // sayfa açıldıktan sonra (ms)
const EN_GEC = 5200;
const BINA_PAYI = 1900; // ilk ışıktan sonra bina inmeye başlar

/** Sayfanın arkasındaki iki sabit sahne ve üstlerindeki karartma. Aynı anda yalnız biri çizer. */
export function sahneKur({ azalt, dusuk, ses }) {
  let kok = null;
  let katlar;
  let karartma;
  let ilk;
  let etkinAd = null;
  let yandi = false;
  let zamanlar = [];
  let nx = 0;
  let ny = 0;
  let x = 0;
  let y = 0;
  let kayma = 0;
  let dinleyen = () => {};

  const sonra = (f, ms) => zamanlar.push(setTimeout(f, ms));

  /** Marka ilk ışıkla görünür. Işık gecikirse de okunmadan kalmaz. */
  function yak() {
    if (yandi || !kok) return;
    yandi = true;
    kok.toggleAttribute('data-isik', true);
    // Binanın kurulması ekrandaki tuvali bir an dondurur. Bu, kesintinin ortasına değil durgun ilk ekrana düşsün.
    if (!navigator.connection?.saveData) sonra(bina.yukle, BINA_PAYI);
  }

  /** İlk şimşek: sahne ve şimşeğin görseli hazır olunca, en erken 1,8 saniyede. Marka onunla yanar. */
  function ilkSimsek() {
    if (document.hidden) {
      document.addEventListener('visibilitychange', ilkSimsek, { once: true });
      return;
    }
    const an = performance.now();
    if (!yandi && an < EN_GEC && (an < ILK_SIMSEK || !sahil.cakabilir())) {
      sonra(ilkSimsek, an < ILK_SIMSEK ? ILK_SIMSEK - an : 120);
      return;
    }
    if (etkinAd === 'sahil') cak();
    yak();
  }

  /** Bir anlık karanlıkta iş yapar: ışık söner, `is` çalışır, ışık geri gelir. */
  function kirp(is) {
    karartma.animate([{}, { opacity: 1 }], { duration: 220, fill: 'forwards' }).finished.then((a) => {
      is();
      a.cancel();
      karartma.animate([{ opacity: 1 }, {}], { duration: 700, easing: 'ease-in' });
    }, () => {});
  }

  const sahil = sahilKur({ azalt, dusuk, hazirOlunca: ilkSimsek });
  const bina = binaKur({ azalt, dusuk, kirp, haber: () => dinleyen() });
  const sahneler = { sahil, bina };

  function cak() {
    const oldu = etkinAd === 'sahil' ? sahil.cak() : etkinAd === 'bina' && bina.cak();
    if (oldu) ses.cal('gok', 5);
    return oldu;
  }

  /** Kapanışta aralık kısalır. Tuval orada 11 saniyede bir kendi de çakar; önce davranılır ki gürültü ışığa uysun. */
  function siradaki() {
    const [en, pay] = kok.dataset.hal === 'b' ? [8200, 2400] : [13000, 11000];
    sonra(() => {
      zamanlar = zamanlar.slice(-4);
      if (!document.hidden) cak();
      siradaki();
    }, en + Math.random() * pay);
  }

  function kay() {
    x += (nx - x) * 0.06;
    y += (ny - y) * 0.06;
    const kat = katlar[etkinAd];
    if (kat) yaz(kat.querySelector('.mo-yedek'), 'transform', `translate3d(${(x * -7).toFixed(2)}px, ${(y * -4).toFixed(2)}px, 0) scale(1.012)`);
    kayma = Math.abs(nx - x) + Math.abs(ny - y) > 0.004 ? requestAnimationFrame(kay) : 0;
  }

  function imlec(e) {
    if (e.pointerType !== 'mouse') return;
    nx = (e.clientX / window.innerWidth) * 2 - 1;
    ny = (e.clientY / window.innerHeight) * 2 - 1;
    sahneler[etkinAd]?.imlec(nx, ny);
    if (!azalt && !kayma) kayma = requestAnimationFrame(kay);
  }

  return {
    bagla(el) {
      kok = el;
      katlar = Object.fromEntries([...el.querySelectorAll('[data-kat]')].map((k) => [k.dataset.kat, k]));
      karartma = el.querySelector('.mo-karartma');
      ilk = document.getElementById('mo-ilk');
      sahil.bagla(katlar.sahil);
      bina.bagla(katlar.bina);
      window.addEventListener('pointermove', imlec, { passive: true });
      sonra(yak, EN_GEC);
      if (!azalt) siradaki();
      return () => {
        zamanlar.forEach(clearTimeout);
        zamanlar = [];
        window.removeEventListener('pointermove', imlec);
        cancelAnimationFrame(kayma);
        kayma = 0;
        sahil.birak();
        bina.birak();
        etkinAd = null;
        yandi = false;
      };
    },
    olc() {
      sahil.boyut();
      bina.olc(kok);
    },
    goster(ad) {
      if (ad === etkinAd) return;
      etkinAd = ad;
      Object.entries(sahneler).forEach(([isim, s]) => {
        s.etkin(isim === ad);
        yaz(katlar[isim], 'visibility', isim === ad ? 'visible' : 'hidden');
      });
      yaz(ilk, 'visibility', ad === 'sahil' ? 'visible' : 'hidden');
      if (ad) sahneler[ad].imlec(nx, ny);
    },
    karart: (v) => yaz(karartma, 'opacity', v),
    yak,
    cak,
    sahil,
    bina,
    zil: (i) => { bina.zil(i); },
    /** Kapanışta kıyı, karanlığın içinden bir şimşekle belirir. */
    karsila() { if (!azalt) cak(); },
    /** Sahnede kaydırma dışında bir şey değişince çağrılır. */
    dinle(f) { dinleyen = f; },
  };
}
