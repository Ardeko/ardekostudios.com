import { belirt, gorselYukle, karis, pencere, sinirla, yaz, yumusak } from './arac';

// Tanıtım çizimindeki diyafonun yeri (görselin yüzdesi): yatay ve dikey çizim.
const DIYAFON = { yatay: [0.1227, 0.4375, 0.0616], dikey: [0.0895, 0.428, 0.076] };
const ADIM = 9; // bir kattaki adım sayısı

/** Apartman. Gerçek zamanlı bina inene kadar (ya da WebGL yoksa) aynı çekimleri görseller oynar. */
export function binaKur({ azalt, dusuk, kirp, haber }) {
  let kat = null;
  let tuval;
  let levha;
  let modul = null;
  let hal = 'yok'; // 'yok' | 'iniyor' | 'hazir' | 'bozuk'
  let gecti = false; // bina ekranda
  let koptu = false;
  let etkin = false;
  let ad = 'kapi';
  let t = 0;
  let kattaki = 0; // binadaki kameranın vardığı kapı: 0 ilki, 1 bir kat aşağısı
  let halka = 0;
  let hedef = null; // sayfadaki pirinç plakanın yeri
  let yakin = { L: 0, T: 0, W: 1, H: 1, u: 0, v: 0, k: 1 };

  const gor = (o) => Object.entries(levha).forEach(([isim, el]) => belirt(el, o[isim] ?? 0));

  /** Kamera duvardaki diyafona süzülür; sonunda çizimdeki plaka sayfadakinin tam altına oturur. */
  function yaklas(e) {
    const { L, T, W, H, u, v, k } = yakin;
    const olcek = k ** e;
    const x = karis(L + u * W, hedef ? hedef.x : L + u * W, e) - u * W * olcek - L;
    const y = karis(T + v * H, hedef ? hedef.y : T + v * H, e) - v * H * olcek - T;
    yaz(levha.sahanlik, 'transform', `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${olcek.toFixed(4)})`);
  }

  const cekim = {
    kapi(d) {
      gor({ sahanlik: 1 });
      yaz(levha.sahanlik, '--acilma', d);
      yaklas(d * 0.05);
    },
    inis1(d) {
      const yuru = sinirla((d - 0.1) / 0.72);
      gor({ sahanlik: 1 - yumusak(0, 0.13, d), merdiven: pencere(d, 0.1, 0.24, 0.7, 0.84), kapi: yumusak(0.86, 1, d) });
      const adim = azalt ? 0 : Math.abs(Math.sin(yuru * ADIM * Math.PI)) * -1.1;
      yaz(levha.merdiven, 'transform', `translate3d(0, ${(adim + yuru * 5).toFixed(2)}%, 0) scale(${(1.04 + yuru * 0.2).toFixed(4)})`);
      yaz(levha.kapi, 'transform', `scale(${(1.07 - 0.07 * yumusak(0.8, 1, d)).toFixed(4)})`);
    },
    diyafon(d) {
      gor({ sahanlik: 1 });
      yaz(levha.sahanlik, '--acilma', 1);
      yaklas(karis(0.05, 1, yumusak(0, 1, d)));
    },
  };

  function ciz() {
    if (gecti) modul.setProgress(ad, t);
    else if (kat) cekim[ad](t);
  }

  /** Seçili zil yalnız diyafonun önünde yanar. */
  const calinan = () => (ad === 'diyafon' ? halka : -1);

  function gec() {
    if (hal !== 'hazir' || gecti || koptu) return;
    gecti = true;
    document.querySelector('.mo').toggleAttribute('data-bina', true);
    modul.setActive(etkin);
    modul.ring(calinan());
    ciz();
    haber();
  }

  async function yukle() {
    if (hal !== 'yok' || !kat) return;
    hal = 'iniyor';
    gorselYukle(kat.querySelector('.mo-yedek'));
    try {
      const { createBina } = await import('../bina/index.js');
      if (koptu) return;
      const kurulan = createBina(tuval, {
        quality: dusuk ? 'low' : 'high',
        reduced: azalt,
        onFloor: (n) => {
          kattaki = n;
          haber();
        },
        onReady: () => {
          if (koptu || hal === 'bozuk') return;
          hal = 'hazir';
          // Görselden binaya geçiş göz önünde olmaz: ışık bir an söner, geri gelince bina yerindedir.
          if (etkin) kirp(gec);
          else gec();
        },
        onError: () => {
          hal = 'bozuk';
          modul?.dispose();
          modul = null;
          if (!gecti) return;
          gecti = false;
          document.querySelector('.mo')?.removeAttribute('data-bina');
          ciz();
          haber();
        },
      });
      if (hal !== 'bozuk') modul = kurulan;
    } catch {
      hal = 'bozuk'; // three inmediyse görseller kalır
    }
  }

  return {
    yukle,
    /** Bina yolda mı? Az sonra gelecekse sayfa görselle başlayıp değiştirmek yerine karanlıkta bekler. */
    bekleniyor: () => hal === 'iniyor',
    /** Aşağıdaki kapının önünde mi? Kamera kaydırmadan yavaştır; yazı onu bekler. */
    vardi: (inen) => (gecti ? kattaki === 1 : inen >= 0.97),
    bagla(el) {
      kat = el;
      koptu = false;
      hal = 'yok';
      tuval = el.querySelector('canvas');
      levha = Object.fromEntries([...el.querySelectorAll('[data-levha]')].map((l) => [l.dataset.levha, l]));
    },
    birak() {
      koptu = true;
      modul?.dispose();
      modul = null;
      gecti = false;
      document.querySelector('.mo')?.removeAttribute('data-bina');
    },
    /** Boyut değişince: çizimdeki plakayı sayfadakinin üstüne getirecek ölçü burada bulunur. */
    olc(kok) {
      const s = levha.sahanlik;
      const plaka = kok.querySelector('.mo-pirinc')?.getBoundingClientRect();
      const sahne = kok.querySelector('.mo-ekip').closest('.mo-sabit').getBoundingClientRect();
      const [u, v, g] = DIYAFON[s.offsetWidth > s.offsetHeight ? 'yatay' : 'dikey'];
      yakin = { L: s.offsetLeft, T: s.offsetTop, W: s.offsetWidth, H: s.offsetHeight, u, v, k: plaka?.width ? plaka.width / (g * s.offsetWidth) : 2.4 };
      if (plaka?.width) hedef = { x: plaka.left - sahne.left + plaka.width / 2, y: plaka.top - sahne.top + plaka.height / 2 };
      modul?.resize();
      ciz();
    },
    ilerle(yeniAd, deger) {
      const degisti = ad !== yeniAd;
      ad = yeniAd;
      t = sinirla(deger);
      ciz();
      if (degisti && gecti) modul.ring(calinan());
    },
    etkin(v) {
      if (etkin === v) return;
      etkin = v;
      if (gecti) modul.setActive(v);
    },
    // Bina yukarıyı artı sayar, sayfa aşağıyı.
    imlec: (x, y) => { if (gecti) modul.setPointer(x, -y); },
    zil(i) {
      halka = i;
      if (gecti) modul.ring(calinan());
    },
    /** Sahanlık penceresindeki şimşek yalnız çizimde vardır. */
    cak() {
      if (gecti || !etkin || azalt || ad === 'inis1') return false;
      levha.sahanlik.querySelector('[data-ad=simsek]').animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.04, easing: 'ease-out' }, { opacity: 0.3, offset: 0.22, easing: 'ease-out' }, { opacity: 0 }],
        { duration: 1700 },
      );
      return true;
    },
  };
}
