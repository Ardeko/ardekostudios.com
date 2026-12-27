import { gorselYukle, sinirla, yaz, yumusak } from './arac';

const ARA = 6000; // iki şimşek arasında en az bu kadar beklenir (ms)

/** Açılış ve kapanıştaki Boğaz. WebGL sahnesi kurulamazsa aynı kadrajın görselleri oynar. */
export function sahilKur({ azalt, dusuk, hazirOlunca }) {
  let kat = null;
  let resim;
  let modul = null;
  let durum = ''; // '' | 'tuval' | 'yedek'
  let etkin = false;
  let p = 0;
  let hal = 'acilis';
  let son = -ARA;
  let koptu = false;

  function ciz() {
    if (durum !== 'yedek') {
      modul?.setProgress(p);
      return;
    }
    const kapanis = hal === 'kapanis';
    yaz(resim.acik, 'opacity', kapanis ? 0 : 1);
    yaz(resim.karanlik, 'opacity', kapanis || p < 0.55 ? 0 : 1);
    yaz(resim.karanlik, '--yayilma', yumusak(0.55, 0.85, p));
    yaz(resim.alcak, 'opacity', kapanis ? 1 : 0);
  }

  function goster(yeni) {
    durum = yeni;
    kat.dataset.durum = yeni;
    ciz();
    hazirOlunca();
  }

  function yedegeGec() {
    if (koptu || durum === 'yedek') return;
    modul?.dispose();
    modul = null;
    gorselYukle(kat.querySelector('.mo-yedek')).then(() => { if (!koptu) goster('yedek'); });
  }

  function yedekteCak() {
    const kareler = azalt
      ? [{ opacity: 0 }, { opacity: 0.45, offset: 0.4 }, { opacity: 0 }]
      : [{ opacity: 0 }, { opacity: 1, offset: 0.045, easing: 'ease-out' }, { opacity: 0.32, offset: 0.24, easing: 'ease-out' }, { opacity: 0 }];
    resim[hal === 'kapanis' ? 'alcak-simsek' : 'simsek'].animate(kareler, { duration: azalt ? 3400 : 1500 });
  }

  return {
    async bagla(el) {
      kat = el;
      koptu = false;
      resim = Object.fromEntries([...el.querySelectorAll('[data-ad]')].map((r) => [r.dataset.ad, r]));
      try {
        const { createSahil } = await import('../sahil/index.js');
        if (koptu) return;
        let hata = false;
        const kurulan = createSahil(el.querySelector('canvas'), {
          quality: dusuk ? 'low' : 'high',
          reduced: azalt,
          onReady: () => { if (!koptu && !hata) goster('tuval'); },
          onError: () => {
            hata = true;
            yedegeGec();
          },
        });
        if (hata) return;
        modul = kurulan;
        modul.setState(hal);
        modul.setProgress(p);
        modul.setActive(etkin);
      } catch {
        yedegeGec();
      }
    },
    birak() {
      koptu = true;
      modul?.dispose();
      modul = null;
      durum = '';
    },
    ilerle(deger) {
      const yeni = sinirla(deger);
      if (yeni === p) return;
      p = yeni;
      ciz();
    },
    hal(ad) {
      if (hal === ad) return;
      hal = ad;
      p = 0;
      modul?.setState(ad);
      ciz();
    },
    etkin(v) {
      if (etkin === v) return;
      etkin = v;
      modul?.setActive(v);
    },
    imlec: (x, y) => modul?.setPointer(x, y),
    boyut: () => modul?.resize(),
    /** Şimşeğin ışığı elde mi: yedekte görseller zaten iner, tuvalde plaka sonradan gelir. */
    cakabilir: () => durum === 'yedek' || (durum === 'tuval'
      && performance.getEntriesByType('resource').some((k) => k.responseEnd > 0 && k.name.includes('-simsek.webp'))),
    /** Çaktıysa true. Sık istekte sahne yalnız bulutun içini aydınlatır, gök gürlemez. */
    cak() {
      if (!durum || !etkin) return false;
      const an = performance.now();
      const erken = an - son < ARA;
      if (durum === 'tuval') modul.strike(1);
      if (erken) return false;
      son = an;
      if (durum === 'yedek') yedekteCak();
      return true;
    },
  };
}
