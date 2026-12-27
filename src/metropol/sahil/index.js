import { bagla } from './doku.js';
import {
  gecis, kadraj, kis, kuleTitremesi, pozlama, simsek, SIMSEK_SURESI, yaklas, yumusak, YUMUSAK_SURE,
} from './hesap.js';
import { aletKur, takimYap } from './takim.js';

const DAR = 0.9;               // en/boy bunun altındaysa dikey kesit (m-) yüklenir
const ILK_CAKMA = 1.8;         // sn
const EN_AZ_ARA = 6;           // sn, iki çakma arası
const AGIR_KARE = 22;          // ms
const DPR_TAVANI = { high: 2, low: 1.25 };
const PIKSEL_TAVANI = { high: 5.2e6, low: 1.6e6 };
const kurulu = new WeakMap();  // tuval -> sahnesi; aynı tuvale iki sahne birden çizmesin

/**
 * Açılış ve kapanış manzarası.
 *
 * `setProgress` iki halde de aynı yolu sürer: 0 sakin, .55–.85 kesinti (yalnız açılışta), .92–1 kararma.
 * `setState` ilerlemeyi sıfırlar; kapanış, hiç `setProgress` çağrılmadan da görünür.
 */
export function createSahil(canvas, {
  base = '/games/metropol-omega/sahil/', quality = 'high', reduced = false, onReady, onError,
} = {}) {
  kurulu.get(canvas)?.dispose();
  const nitelik = quality === 'low' ? 'low' : 'high';
  const dusuk = nitelik === 'low';
  const iptal = new AbortController();
  const inenler = new Map();

  let alet = null;
  let plaka = null;
  let takim = null;            // ekrandaki plakalar
  let kurulan = null;          // ekran oranı değişince arkada hazırlananlar
  let yenidenDene = 0;
  let nesil = 0;               // bağlam kaybında ya da kapanışta artar; eski yüklemeler durur
  let bitti = false;
  let hazir = false;
  let etkin = true;
  let raf = 0;
  let onceki = 0;
  let boyutla = true;
  let ekran = { en: 1, boy: 1 };

  let saat = 0;
  let durum = 'acilis';
  let hedefP = 0;
  let p = 0;
  let kesinti = -0.1;
  let alcalma = 0;             // 0 açılış plakaları, 1 alçalmış cisim
  let atla = false;            // kimse bakmazken değişen şeyin geçişi oynamaz
  const goz = { x: 0, y: 0, hx: 0, hy: 0 };
  const kule = { yanik: true, an: -99, isik: 1 };
  const belirme = { v: 0, an: -1 };
  const cakma = { an: -99, guc: 0, sonraki: ILK_CAKMA, istek: 0 };
  const parilti = { an: -99, guc: 0 };
  const hiz = { ornek: [], bekle: 60, olcek: 1, once: 0, kilit: false };

  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: dusuk ? 'default' : 'high-performance',
    failIfMajorPerformanceCaveat: true, // ekran kartı yoksa duran görsel, takılan sahneden iyidir
  });

  /* ---------- yükleme ---------- */

  const indir = (ad) => {
    if (!inenler.has(ad)) {
      const is = fetch(base + ad, { signal: iptal.signal }).then((r) => {
        if (!r.ok) throw new Error(`${ad}: ${r.status}`);
        return ad.endsWith('.json') ? r.json() : r.blob();
      });
      is.catch(() => inenler.delete(ad));
      inenler.set(ad, is);
    }
    return inenler.get(ad);
  };

  const takimAdi = () => (ekran.en / ekran.boy < DAR ? 'm' : 'g');
  const isikPlakasi = () => takim?.d[durum === 'kapanis' ? 'alcak-simsek' : 'simsek'];

  /** Ekranda olmasa da olur: sırayla iner, biri gelmezse sahne onsuz sürer. */
  const arkadaYukle = async (T, adlar) => {
    for (const ad of adlar) {
      await T.iste(ad).catch(() => {});
      if (T.silindi) return;
      cizIste();
    }
  };
  const gerekenler = () => (durum === 'kapanis' ? ['alcak', 'su', 'alcak-simsek'] : ['acik', 'su', 'simsek', 'karanlik']);
  const gerisiniYukle = async (T) => {
    await arkadaYukle(T, gerekenler());
    if (!T.silindi) birakilan(T);
  };
  const birakilan = (T) => {
    if (alcalma === 1 && durum === 'kapanis') T.birak('acik', 'karanlik', 'cisimsiz', 'simsek');
    if (alcalma === 0 && durum === 'acilis') T.birak('alcak', 'alcak-simsek', 'harita-alcak');
  };

  const takimKur = async (jeton) => {
    const T = takimYap({ gl, alet, plaka, ad: takimAdi(), indir, dusuk, surer: () => jeton === nesil });
    kurulan?.sil();
    kurulan = T;
    const once = ['acik'];
    if (durum === 'kapanis') once.push('alcak');
    else if (belirme.v < 1) once.push('cisimsiz');
    // sahne başladıktan sonra gelen takım eksiksiz olmalı, yoksa sönmüş şehir bir an geri yanar
    if (hazir) once.push(...gerekenler());
    try {
      await Promise.all(once.map(T.iste));
    } catch (e) {
      T.sil();
      if (kurulan === T) kurulan = null;
      throw e;
    }
    if (jeton !== nesil || T.silindi) return;
    kurulan = null;
    if (hazir) {
      takim?.sil();
      T.dalgaGecis = 1;
      T.birak('dalgaEski');
    }
    takim = T;
    alcalma = durum === 'kapanis' && T.d.alcak ? 1 : 0;
    hiz.bekle = 60;
    if (!hazir) {
      p = hedefP;
      hazir = true;
      ciz();
      onReady?.();
    }
    cizIste();
    gerisiniYukle(T);
  };

  const kur = async () => {
    const jeton = ++nesil;
    try {
      const ilk = takimAdi();
      ['harita', 'acik', durum === 'kapanis' ? 'alcak' : 'cisimsiz'].forEach((ad) => indir(`${ilk}-${ad}.webp`));
      const [bilgi, yeni] = await Promise.all([indir('plaka.json'), aletKur(gl, dusuk, () => jeton === nesil)]);
      if (jeton !== nesil) { yeni?.sil(); return; }
      plaka = bilgi;
      alet = yeni;
      await takimKur(jeton);
    } catch (e) {
      if (jeton !== nesil || gl.isContextLost()) return;
      dur();
      onError?.(e);
    }
  };

  /* ---------- zaman ---------- */

  const cak = (guc) => {
    cakma.an = saat;
    cakma.guc = guc;
    cakma.istek = 0;
    cakma.sonraki = saat + 11 + 13 * Math.random();
    if (belirme.an < 0) belirme.an = saat;
    cizIste();
  };

  /** Altı saniyeden sık istenirse çakmaz, bulutun içi uzaktan aydınlanır. Işık daha inmediyse inince çakar. */
  const simsekIste = (guc) => {
    if (!isikPlakasi()) { cakma.istek = guc; return; }
    cakma.istek = 0;
    if (saat - cakma.an >= EN_AZ_ARA) cak(guc);
    else if (saat - cakma.an > SIMSEK_SURESI && saat - parilti.an > YUMUSAK_SURE) {
      parilti.an = saat;
      parilti.guc = 0.3 * guc;
      cizIste();
    }
  };

  /** O şey ilk şimşeğe kadar yoktur; çakınca görünür, sonra buluttan yavaşça sıyrılır. Işık hiç inmezse şimşeği beklemez. */
  const belirmeAdimi = (dt) => {
    if (belirme.an < 0) {
      if (isikPlakasi() && (saat >= ILK_CAKMA || hedefP > 0.25)) cak(1);
      else if (hedefP > 0.45 || saat > ILK_CAKMA + 10) belirme.an = saat;
      return;
    }
    const t = saat - belirme.an;
    const v = reduced ? gecis(0.2, 2.2, t) : 0.62 * gecis(0, 0.04, t) + 0.38 * gecis(0.6, 7, t);
    belirme.v = Math.min(1, Math.max(v, belirme.v + (hedefP > 0.45 ? dt / 0.6 : 0)));
    if (belirme.v === 1) takim.birak('cisimsiz');
  };

  /** Kaydırma ne kadar hızlı olursa olsun şehir en az bir saniyede söner; Kız Kulesi en son. */
  const kesintiAdimi = (dt) => {
    const hedef = takim.d.karanlik && belirme.v === 1 ? -0.1 + 1.2 * kis((p - 0.55) / 0.3) : -0.1;
    const hemen = atla || p === 1; // ekran karanlıkken döngü durur, yarım kalan geçiş geri dönünce görünmesin
    const adim = reduced || hemen ? 9 : dt * 1.1;
    kesinti += kis(hedef - kesinti, -adim, adim);
    const yanik = kesinti < 0.985;
    if (hemen || yanik !== kule.yanik) { kule.yanik = yanik; kule.an = hemen ? -99 : saat; }
    const t = saat - kule.an;
    kule.isik = reduced ? +yanik : yanik ? gecis(0, 0.5, t) : kuleTitremesi(t);
  };

  const halAdimi = (dt) => {
    const { d } = takim;
    const yon = durum === 'kapanis' ? (d.alcak ? 1 : 0) : (d.acik ? -1 : 0);
    const eski = alcalma;
    alcalma = kis(alcalma + yon * (atla ? 1 : dt / 0.9));
    if (alcalma !== eski) birakilan(takim);
  };

  const adimla = (dt) => {
    saat += dt;
    if (atla) cakma.guc = parilti.guc = 0;
    const yay = (sure) => 1 - Math.exp(-dt / sure);
    p = Math.abs(hedefP - p) < 1e-4 || reduced || atla ? hedefP : p + (hedefP - p) * yay(0.12);
    goz.x += (goz.hx - goz.x) * yay(0.45);
    goz.y += (goz.hy - goz.y) * yay(0.45);
    if (takim.dalgaGecis < 1) {
      takim.dalgaGecis = Math.min(1, takim.dalgaGecis + dt / 1.4);
      if (takim.dalgaGecis === 1) takim.birak('dalgaEski');
    }
    if (cakma.istek) simsekIste(cakma.istek);
    if (belirme.v < 1) belirmeAdimi(dt);
    kesintiAdimi(dt);
    halAdimi(dt);
    atla = false;
    if (!reduced && durum === 'kapanis' && alcalma === 1 && isikPlakasi() && saat >= cakma.sonraki) cak(0.7 + 0.3 * Math.random());
  };

  /** Azaltılmış harekette yalnız süren bir geçiş varken kare istenir. */
  const suruyor = () => {
    if (!reduced) return p < 1 || hedefP < 1;
    return p !== hedefP || saat - cakma.an < YUMUSAK_SURE || saat - parilti.an < YUMUSAK_SURE || takim.dalgaGecis < 1
      || (durum === 'kapanis' ? alcalma < 1 : alcalma > 0 || belirme.v < 1);
  };

  /* ---------- çizim ---------- */

  const boyutUygula = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_TAVANI[nitelik]) * hiz.olcek;
    const o = dpr * Math.min(1, Math.sqrt(PIKSEL_TAVANI[nitelik] / (ekran.en * ekran.boy * dpr * dpr)));
    canvas.width = Math.max(2, Math.round(ekran.en * o));
    canvas.height = Math.max(2, Math.round(ekran.boy * o));
    boyutla = false;
  };

  /** Hangi iki plaka, nasıl karışıyor. Aynı anda ikiden fazlası okunmaz. */
  const plakaSec = () => {
    const { d } = takim;
    if (alcalma === 1) return { A: d.alcak, kip: 0 };
    if (alcalma > 0) return { A: (kesinti > 0.5 && d.karanlik) || d.acik, B: d.alcak, kip: 1, oran: gecis(0, 1, alcalma) };
    if (belirme.v < 1 && d.cisimsiz) return { A: d.cisimsiz, B: d.acik, kip: 2, oran: belirme.v };
    if (kesinti >= 1.095 && kule.isik < 0.001) return { A: d.karanlik, kip: 0 };
    if (kesinti > -0.099) return { A: d.acik, B: d.karanlik, kip: 3 };
    return { A: d.acik, kip: 0 };
  };

  /** Paralaks payı yakınlaşmadan gelir; imleç ortadayken kare, yedek görselle birebir aynıdır. */
  const kadrajSec = (kutu) => {
    const [k0, k1] = takim.kes;
    const kay = reduced ? [0, 0] : [
      goz.x * 0.0105 + Math.sin(saat * 0.13) * 0.0016,
      goz.y * 0.0055 + Math.sin(saat * 0.097) * 0.0009 - p * 0.006,
    ];
    const [px, py] = kay.map(Math.abs);
    const k = kadraj(ekran.en / ekran.boy, takim, plaka);
    const yakin = reduced ? 1 : 1 + p * (alcalma > 0.5 ? 0.06 : 0.11);
    const z = Math.max(yakin, k.en / (k1 - k0 - 2 * px), k.boy / (1 - 2 * py));
    const y = yaklas(k, [(kutu[0] + kutu[2]) / 2, (kutu[1] + kutu[3]) / 2], z);
    y.x = kis(y.x, k0 + px, k1 - px - y.en);
    y.y = kis(y.y, py, 1 - py - y.boy);
    return { ...y, kay };
  };

  function ciz() {
    const { d, kes: [k0, k1] } = takim;
    const { A, B = A, kip, oran = 0 } = plakaSec();
    if (!A || !B) return;
    if (boyutla) boyutUygula();
    const kutu = alcalma > 0 ? plaka.cisimAlcak : plaka.cisim;
    const k = kadrajSec(kutu);

    const gecen = saat - cakma.an;
    const [bir, iki] = reduced ? [yumusak(gecen), 0] : simsek(gecen);
    const s1 = bir * cakma.guc + yumusak(saat - parilti.an) * parilti.guc;
    const s2 = iki * cakma.guc;
    const isik = d[alcalma > 0.5 ? 'alcak-simsek' : 'simsek'];
    const parlak = isik && s1 + s2 > 0.0005;

    gl.viewport(0, 0, canvas.width, canvas.height);
    const u = alet.sahne.kullan();
    bagla(gl, u, {
      uA: A, uB: B, uIsik: parlak ? isik : A, uHarita: (alcalma > 0 && d['harita-alcak']) || d.harita,
      uDalga: d.dalga, uDalga2: d.dalgaEski ?? d.dalga, uGurultu: alet.gurultuDoku,
    });
    const pay = k.en / (k1 - k0) / canvas.width;
    const lod = (x) => Math.max(0, Math.log2(x.en * pay) - 0.3);
    gl.uniform2f(u.uBoy, canvas.width, canvas.height);
    gl.uniform2f(u.uKes, k0, 1 / (k1 - k0));
    gl.uniform2f(u.uKenar, k0, k1);
    gl.uniform1f(u.uSu, plaka.suUst);
    gl.uniform4f(u.uKadraj, k.x, k.y, k.en, k.boy);
    gl.uniform2f(u.uKay, ...k.kay);
    gl.uniform4f(u.uCisim, ...kutu);
    gl.uniform2f(u.uKule, ...plaka.kule);
    gl.uniform4f(u.uLod, lod(A), lod(B), lod(d.dalga), lod(isik ?? A));
    gl.uniform1f(u.uT, reduced ? 3 : saat);
    gl.uniform1i(u.uKare, reduced ? 1 : Math.floor(saat * 24) & 4095);
    gl.uniform1i(u.uKip, kip);
    gl.uniform1f(u.uOran, oran);
    gl.uniform1f(u.uKesinti, kesinti);
    gl.uniform1f(u.uKuleIsik, kule.isik);
    gl.uniform1f(u.uGerilim, reduced || kesinti <= 0 || kesinti >= 1 ? 1 : 1 - 0.14 * Math.max(0, Math.sin(saat * 5.1) * Math.sin(saat * 1.7)));
    gl.uniform1f(u.uDalgaGecis, gecis(0, 1, takim.dalgaGecis));
    gl.uniform1f(u.uTutam, reduced ? 0 : 0.0019);
    gl.uniform3f(u.uSimsek, s1, s2, parlak ? 1 : 0);
    gl.uniform1f(u.uPoz, pozlama(p));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- döngü ---------- */

  /** Kare uzun sürerse çözünürlük basamak basamak iner; inmek bir şey değiştirmiyorsa darboğaz başka yerdedir. */
  const olc = (ms) => {
    if (hiz.kilit || reduced || ms > 250) return;
    if (hiz.bekle > 0) { hiz.bekle--; return; }
    hiz.ornek.push(ms);
    if (hiz.ornek.length < 40) return;
    const orta = hiz.ornek.sort((a, b) => a - b)[20];
    hiz.ornek = [];
    if (hiz.once && orta > hiz.once * 0.93) {
      hiz.olcek /= 0.82;
      hiz.kilit = true;
      boyutla = true;
    } else if (orta > AGIR_KARE && hiz.olcek > 0.45) {
      hiz.once = orta;
      hiz.olcek *= 0.82;
      hiz.bekle = 20;
      boyutla = true;
    } else hiz.once = 0;
  };

  const calisir = () => hazir && !bitti && etkin && takim && !document.hidden && !gl.isContextLost();
  function cizIste() {
    if (!raf && calisir()) raf = requestAnimationFrame(kare);
  }
  function dur() {
    cancelAnimationFrame(raf);
    raf = 0;
    onceki = 0;
    hiz.ornek = [];
    hiz.bekle = Math.max(hiz.bekle, 20);
  }
  function kare(simdi) {
    raf = 0;
    if (!calisir()) return;
    const ms = onceki ? simdi - onceki : 16;
    onceki = simdi;
    olc(ms);
    adimla(Math.min(ms, 60) / 1000);
    if (takimAdi() !== takim.ad && !kurulan && saat >= yenidenDene) {
      takimKur(nesil).catch(() => { yenidenDene = saat + 8; });
    }
    ciz();
    if (suruyor()) cizIste(); else onceki = 0;
  }

  /* ---------- olaylar ---------- */

  const olcuAl = () => {
    const en = canvas.clientWidth, boy = canvas.clientHeight;
    if (!en || !boy || (en === ekran.en && boy === ekran.boy)) return;
    ekran = { en, boy };
    boyutla = true;
    cizIste();
  };
  const gorunurluk = () => { if (document.hidden) dur(); else cizIste(); };
  const kaybol = (e) => {
    e.preventDefault();
    dur();
    nesil++;
    takim = kurulan = alet = null;
  };
  const gozlemci = typeof ResizeObserver === 'function' ? new ResizeObserver(olcuAl) : null;

  if (gl) {
    olcuAl();
    gozlemci?.observe(canvas);
    canvas.addEventListener('webglcontextlost', kaybol);
    canvas.addEventListener('webglcontextrestored', kur);
    document.addEventListener('visibilitychange', gorunurluk);
  }
  // setState oluşturmanın hemen ardından gelirse yalnız o halin plakaları insin
  queueMicrotask(() => {
    if (bitti) return;
    if (gl) kur(); else onError?.(new Error('WebGL2 yok'));
  });

  const sahne = {
    setProgress(x) {
      hedefP = kis(Number(x) || 0);
      cizIste();
    },
    setState(yeni) {
      if (yeni === durum || (yeni !== 'acilis' && yeni !== 'kapanis')) return;
      durum = yeni;
      atla ||= !calisir();
      cakma.istek = 0;
      hedefP = p = 0;
      cakma.sonraki = saat + 2.6 + 2 * Math.random();
      if (yeni === 'kapanis') { belirme.v = 1; belirme.an = saat; }
      if (takim) gerisiniYukle(takim);
      cizIste();
    },
    setPointer(nx, ny) {
      goz.hx = kis(Number(nx) || 0, -1, 1);
      goz.hy = kis(Number(ny) || 0, -1, 1);
    },
    strike(power = 1) {
      const guc = kis(Number(power) || 0);
      if (guc && etkin && !bitti && !document.hidden) simsekIste(guc);
    },
    setActive(acik) {
      etkin = !!acik;
      if (etkin) cizIste(); else { atla = true; dur(); }
    },
    resize: olcuAl,
    dispose() {
      if (bitti) return;
      bitti = true;
      nesil++;
      dur();
      iptal.abort();
      gozlemci?.disconnect();
      canvas.removeEventListener('webglcontextlost', kaybol);
      canvas.removeEventListener('webglcontextrestored', kur);
      document.removeEventListener('visibilitychange', gorunurluk);
      kurulan?.sil();
      takim?.sil();
      alet?.sil();
      takim = kurulan = alet = null;
      inenler.clear();
      if (kurulu.get(canvas) === sahne) kurulu.delete(canvas);
    },
  };
  kurulu.set(canvas, sahne);
  return sahne;
}
