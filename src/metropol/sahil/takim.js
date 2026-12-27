import { ac, doku, dokuyaCiz, program, yukle } from './doku.js';
import { BIRLES, DALGA, DINGIN, FARK, GENIS, GURULTU, KIYI, SAHNE, TEPE } from './golge.js';

const ESIK_ALCAK = [0.54, 0.64];

/** Bağlam başına bir kez kurulanlar: programlar, tampon, gürültü dokusu. */
export async function aletKur(gl, dusuk, surer) {
  const kaynak = {
    sahne: SAHNE(dusuk), gurultu: GURULTU, genis: GENIS, kiyi: KIYI, dingin: DINGIN, birles: BIRLES, dalga: DALGA, fark: FARK,
  };
  const adlar = Object.keys(kaynak);
  const a = {};
  for (const ad of adlar) a[ad] = program(gl, TEPE, kaynak[ad]);
  a.tampon = gl.createFramebuffer();
  a.vao = gl.createVertexArray();
  gl.bindVertexArray(a.vao);
  gl.disable(gl.DITHER);
  a.sil = () => {
    for (const ad of adlar) a[ad].sil();
    a.gurultuDoku?.sil();
    gl.deleteFramebuffer(a.tampon);
    gl.deleteVertexArray(a.vao);
  };
  await Promise.all(adlar.map((ad) => a[ad].hazir()));
  if (!surer()) { a.sil(); return null; }
  a.gurultuDoku = doku(gl, 256, 256, { kademe: true, tekrar: gl.REPEAT });
  dokuyaCiz(gl, a.tampon, a.gurultuDoku, a.gurultu, {});
  a.gurultuDoku.kademele();
  return a;
}

/**
 * Bir ekran oranının plakaları (g: 16:9, m: dikey kesit). `iste(ad)` plakayı bir kez indirir, suyunu
 * dalgasından ayırır ve `d[ad]` altına koyar; sahne dalgayı her karede yeniden bindirir.
 */
export function takimYap({ gl, alet, plaka, ad, indir, dusuk, surer }) {
  const kes = ad === 'm' ? plaka.mobilKesit : [0, 1];
  const [k0, k1] = kes;
  const T = { ad, kes, d: {}, dalgaGecis: 1, silindi: false };
  const { d } = T;
  const isler = {};
  const yasar = () => surer() && !T.silindi;

  const ciz = (hedef, prog, dokular, ayarla) => dokuyaCiz(gl, alet.tampon, hedef, prog, dokular, (u) => {
    gl.uniform2f(u.uKes, k0, 1 / (k1 - k0));
    if (u.uSu) gl.uniform1f(u.uSu, plaka.suUst);
    if (u.uKule) gl.uniform2f(u.uKule, ...plaka.kule);
    ayarla?.(u);
  });

  const getir = async (isim, secenek) => {
    const blob = await indir(`${ad}-${isim}.webp`);
    if (!yasar()) return null;
    const resim = await ac(blob, dusuk && isim !== 'su' ? 1080 : 0);
    return yasar() ? yukle(gl, resim, secenek, yasar) : null;
  };
  const RENK = { srgb: true, kademe: true };

  const bulandir = (kaynak, maske, sabit = [0, 0]) => {
    const en = Math.round(kaynak.en / 4), boy = Math.round(kaynak.boy / 4);
    const ara = doku(gl, en, boy, RENK);
    const son = doku(gl, en, boy, { srgb: true });
    const ayar = (yatay) => (u) => {
      gl.uniform1f(u.uYatay, yatay);
      gl.uniform1f(u.uSatir, kaynak.boy);
      gl.uniform2f(u.uSabit, ...sabit);
    };
    ciz(ara, alet.dingin, { uA: kaynak, uHarita: maske }, ayar(0));
    ara.kademele();
    ciz(son, alet.dingin, { uA: ara, uHarita: maske }, ayar(1));
    ara.sil();
    return son;
  };

  /** Kaba haritadan gerçek kıyı çizgisi. `kutu`: alçalan cismin suya sarkabildiği yer. */
  const kiyiBul = (ham, kutu = [2, 2, 2, 2]) => {
    const kaba = d['harita-kaba'];
    const genis = doku(gl, kaba.en >> 1, kaba.boy >> 1, { kademe: true });
    ciz(genis, alet.genis, { uHarita: kaba });
    genis.kademele();
    const suRengi = bulandir(ham, genis, [0.0266, 0.0153]);
    const son = doku(gl, kaba.en, kaba.boy, { kademe: true });
    ciz(son, alet.kiyi, { uA: ham, uB: suRengi, uHarita: kaba, uGenis: genis }, (u) => {
      gl.uniform4f(u.uKutu, ...kutu);
      gl.uniform1f(u.uSatir, ham.boy);
    });
    son.kademele();
    genis.sil();
    suRengi.sil();
    return son;
  };

  const dingin = (ham, bulanik, maske, esik = [0, 0]) => {
    const son = doku(gl, ham.en, ham.boy, RENK);
    ciz(son, alet.birles, { uA: ham, uB: bulanik, uHarita: maske }, (u) => gl.uniform2f(u.uEsik, ...esik));
    son.kademele();
    return son;
  };

  const dalgaCiz = (evreler) => {
    const en = ad === 'm' ? 640 : 1280;
    const hedef = doku(gl, en, Math.round((en * (1 - plaka.suUst) * 9) / (16 * (k1 - k0))), { kademe: true });
    ciz(hedef, alet.dalga, { uA: d.ham, uB: d.bulanik, uSuE: evreler ?? d.ham, uHarita: d.harita, uGurultu: alet.gurultuDoku }, (u) => gl.uniform1f(u.uEvre, evreler ? 1 : 0));
    hedef.kademele();
    return hedef;
  };

  const plakaGetir = async (isim, maskeAdi, { kutu, esik } = {}) => {
    const maske = kutu ? 'harita-kaba' : 'acik';
    const [ham] = await Promise.all([getir(isim, RENK), d[maskeAdi] || T.iste(maske)]);
    if (!ham || !yasar()) return null;
    if (kutu) d[maskeAdi] ??= kiyiBul(ham, kutu);
    const bulanik = bulandir(ham, d[maskeAdi]);
    const son = dingin(ham, bulanik, d[maskeAdi], esik);
    ham.sil();
    bulanik.sil();
    return son;
  };
  const isikGetir = async (parlakAd, sakinAd, maskeAdi, { kutu, esik } = {}) => {
    await T.iste(sakinAd);
    const parlak = await plakaGetir(parlakAd, maskeAdi, { esik });
    if (!parlak || !d[sakinAd]) { parlak?.sil(); return null; }
    const fark = doku(gl, parlak.en, parlak.boy, RENK);
    ciz(fark, alet.fark, { uA: parlak, uB: d[sakinAd], uHarita: d[maskeAdi], uKaba: d['harita-kaba'] }, (u) => {
      gl.uniform4f(u.uEski, ...plaka.cisim);
      gl.uniform4f(u.uYeni, ...(kutu ?? [0, 0, 0, 0]));
    });
    fark.kademele();
    parlak.sil();
    return fark;
  };

  const yollar = {
    'harita-kaba': () => getir('harita', { kademe: true }),
    cisimsiz: () => getir('cisimsiz', RENK),
    async acik() {
      const [ham] = await Promise.all([getir('acik', RENK), T.iste('harita-kaba')]);
      if (!ham || !yasar()) return null;
      d.harita ??= kiyiBul(ham);
      const bulanik = bulandir(ham, d.harita);
      const son = dingin(ham, bulanik, d.harita);
      if (d.dalga) { ham.sil(); bulanik.sil(); return son; }
      d.ham = ham;
      d.bulanik = bulanik;
      d.dalga = dalgaCiz(null);
      return son;
    },
    async su() {
      const [evreler] = await Promise.all([getir('su', { kademe: true }), d.ham || T.iste('acik')]);
      if (!evreler || !yasar()) return null;
      d.dalgaEski = d.dalga;
      d.dalga = dalgaCiz(evreler);
      T.dalgaGecis = 0;
      T.birak('ham', 'bulanik');
      evreler.sil();
      return null;
    },
    karanlik: () => plakaGetir('karanlik', 'harita', { esik: [0.49, 0.57] }),
    // cismin parıltısı da 0,5'e yaklaşır; alçalmışken eşik onun üstünde kalır
    alcak: () => plakaGetir('alcak', 'harita-alcak', { kutu: plaka.cisimAlcak, esik: ESIK_ALCAK }),
    simsek: () => isikGetir('simsek', 'acik', 'harita'),
    'alcak-simsek': () => isikGetir('alcak-simsek', 'alcak', 'harita-alcak', { kutu: plaka.cisimAlcak, esik: ESIK_ALCAK }),
  };

  T.iste = (isim) => {
    isler[isim] ??= yollar[isim]().then((x) => {
      if (!x) return;
      if (yasar()) d[isim] = x; else x.sil();
    }, (e) => {
      delete isler[isim];
      throw e;
    });
    return isler[isim];
  };
  T.birak = (...isimler) => {
    for (const i of isimler) { d[i]?.sil(); delete d[i]; delete isler[i]; }
  };
  T.sil = () => {
    T.silindi = true;
    T.birak(...Object.keys(d));
  };
  return T;
}
