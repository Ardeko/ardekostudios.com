// Sayfanın sesi. Kayıt yok, hepsi tarayıcıda üretilir. Ziyaretçi açmadan bağlam bile kurulmaz.
const TERCIH = 'metropol-omega-ses';

// rüzgâr, rüzgârın boğukluğu (Hz), uğultu, uğultunun kayması (sent)
const ORTAM = {
  sahil: [0.85, 6500, 0.5, 0],
  karanlik: [0.4, 1400, 0.12, -300],
  merdiven: [0.2, 420, 0.3, -200],
  sokak: [0.7, 3800, 0.3, 0],
  bogaz: [0.75, 5200, 0.95, -400],
};

const rasgele = (a, b) => a + Math.random() * (b - a);

function gurultu(ac, saniye, kahve) {
  const n = Math.floor(ac.sampleRate * saniye);
  const tampon = ac.createBuffer(1, n, ac.sampleRate);
  const d = tampon.getChannelData(0);
  let b = 0;
  for (let i = 0; i < n; i += 1) {
    const w = Math.random() * 2 - 1;
    b = (b + 0.02 * w) / 1.02;
    d[i] = kahve ? b * 3.5 : w;
  }
  // Döngünün eki duyulmasın diye son çeyrek saniye başa karışır.
  const k = Math.floor(ac.sampleRate / 4);
  for (let i = 0; i < k; i += 1) {
    const a = i / k;
    d[i] = d[i] * Math.sqrt(a) + d[n - k + i] * Math.sqrt(1 - a);
  }
  tampon.dongu = (n - k) / ac.sampleRate;
  return tampon;
}

/** Taş merdiven boşluğu: birkaç erken yansıma, ardından tizi çabuk sönen uzun kuyruk. */
function bosluk(ac) {
  const n = Math.floor(ac.sampleRate * 2.6);
  const tampon = ac.createBuffer(2, n, ac.sampleRate);
  for (let kanal = 0; kanal < 2; kanal += 1) {
    const d = tampon.getChannelData(kanal);
    let s = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / ac.sampleRate;
      const kes = 0.75 * Math.exp(-t * 2.2) + 0.06;
      s += kes * (Math.random() * 2 - 1 - s);
      d[i] = s * Math.exp(-t * 2.9) * Math.min(1, t * 60);
    }
    [0.011, 0.019, 0.028, 0.043, 0.061].forEach((t, i) => {
      d[Math.floor((t + kanal * 0.0017) * ac.sampleRate)] += (i % 2 ? -0.7 : 0.8) * (1 - i * 0.14);
    });
  }
  return tampon;
}

export function sesKur() {
  const dinleyenler = new Set();
  const son = {};
  let ac = null;
  let ana;
  let kuru;
  let islak;
  let beyaz;
  let kahve;
  let yer;
  let ortamAdi = 'sahil';
  let acik = false;

  const suzgec = (tur, f, q = 0.7) => {
    const s = ac.createBiquadFilter();
    s.type = tur;
    s.frequency.value = f;
    s.Q.value = q;
    return s;
  };
  const kazanc = (v = 0) => {
    const g = ac.createGain();
    g.gain.value = v;
    return g;
  };
  const dizi = (...dugumler) => {
    dugumler.reduce((a, b) => { a.connect(b); return b; });
    return dugumler[dugumler.length - 1];
  };
  const ses = (tur, f, t, sure) => {
    const o = ac.createOscillator();
    o.type = tur;
    o.frequency.value = f;
    o.start(t);
    if (sure) o.stop(t + sure);
    return o;
  };
  const kaynak = (tampon, t, sure) => {
    const s = ac.createBufferSource();
    s.buffer = tampon;
    s.loop = true;
    s.loopEnd = tampon.dongu;
    s.start(t, Math.random() * tampon.dongu);
    if (sure) s.stop(t + sure);
    return s;
  };
  /** Kısa sesin kabuğu: [saniye, değer] çiftleri. */
  const zarf = (t, noktalar) => {
    const g = kazanc(0);
    g.gain.setValueAtTime(0, t);
    noktalar.forEach(([sn, v]) => g.gain.linearRampToValueAtTime(v, t + sn));
    return g;
  };
  const cikis = (dugum, yanki = 0.35, taraf = 0) => {
    const p = ac.createStereoPanner();
    p.pan.value = taraf;
    dugum.connect(p);
    p.connect(kuru);
    dizi(p, kazanc(yanki), islak);
  };
  const salla = (param, f, miktar) => dizi(ses('sine', f, ac.currentTime), kazanc(miktar)).connect(param);

  function kur() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime;
    ana = kazanc(0);
    const tavan = ac.createDynamicsCompressor();
    tavan.threshold.value = -14;
    tavan.ratio.value = 8;
    dizi(ana, tavan, ac.destination);
    kuru = kazanc(1);
    kuru.connect(ana);
    islak = ac.createConvolver();
    islak.buffer = bosluk(ac);
    dizi(islak, kazanc(0.5), ana);
    beyaz = gurultu(ac, 3, false);
    kahve = gurultu(ac, 6, true);

    // Rüzgâr: gövdesi kahverengi gürültü, üstünde ince bir ıslık. İkisi ayrı ritimde kabarır.
    const boguk = suzgec('lowpass', 6500);
    const ruzgar = kazanc(0);
    const govde = suzgec('bandpass', 340, 0.6);
    const govdeSes = kazanc(0.9);
    dizi(kaynak(kahve, t), govde, govdeSes, boguk, ruzgar, ana);
    salla(govdeSes.gain, 0.083, 0.38);
    salla(govde.frequency, 0.19, 120);
    const islik = suzgec('bandpass', 900, 7);
    const islikSes = kazanc(0.02);
    dizi(kaynak(beyaz, t), islik, islikSes, boguk);
    salla(islikSes.gain, 0.057, 0.017);
    salla(islik.frequency, 0.071, 260);

    // Uğultu: iki yakın ses birbirini döver. Üst katlar, bası çıkaramayan küçük hoparlör için.
    const ugultu = kazanc(0);
    const nefes = kazanc(0.8);
    const tonlar = [[41, 0.34], [41.7, 0.3], [82.3, 0.12], [123.4, 0.07], [164.6, 0.03]].map(([f, v]) => {
      const o = ses(f > 60 ? 'triangle' : 'sine', f, t);
      dizi(o, kazanc(v), nefes);
      return o;
    });
    dizi(kaynak(kahve, t), suzgec('lowpass', 95), kazanc(0.5), nefes);
    salla(nefes.gain, 0.047, 0.18);
    dizi(nefes, ugultu, ana);

    yer = { ruzgar, boguk, ugultu, tonlar };
  }

  function yerlestir(sure = 1.4) {
    if (!ac) return;
    const [r, b, u, k] = ORTAM[ortamAdi];
    const t = ac.currentTime;
    yer.ruzgar.gain.setTargetAtTime(r * 0.5, t, sure);
    yer.boguk.frequency.setTargetAtTime(b, t, sure * 0.7);
    yer.ugultu.gain.setTargetAtTime(u * 0.32, t, sure);
    yer.tonlar.forEach((o) => o.detune.setTargetAtTime(k, t, sure));
  }

  const sesler = {
    /** Uzak gök gürültüsü. Çatırtısı yok; yuvarlanarak gelir, şimşekten sonra. */
    gok(t, uzak = rasgele(2.2, 3.6)) {
      const b = t + uzak;
      const kes = suzgec('lowpass', 700);
      kes.frequency.setValueAtTime(700, b);
      kes.frequency.exponentialRampToValueAtTime(85, b + 4.6);
      const z = [[0.22, 0.9]];
      for (let s = 0.5; s < 4.2; s += rasgele(0.28, 0.6)) z.push([s, rasgele(0.35, 1) * Math.exp(-s * 0.55)]);
      z.push([5.2, 0]);
      cikis(dizi(kaynak(kahve, b, 5.4), kes, zarf(b, z), kazanc(1.5)), 0.6, rasgele(-0.4, 0.4));
      const alt = ses('sine', 48, b, 3);
      alt.frequency.exponentialRampToValueAtTime(29, b + 2.8);
      cikis(dizi(alt, zarf(b, [[0.3, 0.32], [2.9, 0]])), 0);
    },
    basamak(t) {
      son.ayak = -(son.ayak ?? 0.16);
      const guc = rasgele(0.75, 1);
      cikis(dizi(kaynak(kahve, t, 0.2), suzgec('bandpass', rasgele(170, 220), 1.1), zarf(t, [[0.005, guc * 1.7], [0.1, 0]])), 0.5, son.ayak);
      cikis(dizi(kaynak(beyaz, t, 0.1), suzgec('bandpass', rasgele(1500, 2100), 1.4), zarf(t, [[0.002, guc * 0.14], [0.032, 0]])), 0.7, son.ayak);
      cikis(dizi(kaynak(beyaz, t + 0.03, 0.12), suzgec('highpass', 3600), zarf(t + 0.03, [[0.02, 0.012], [0.09, 0]])), 0.4, son.ayak);
    },
    /** Kapı otomatiği: şebeke tonlu, küçük hoparlörden çıkan kuru bir vızıltı. */
    diyafon(t) {
      const kutu = kazanc(1);
      const oyna = kazanc(0.75);
      dizi(ses('square', 33, t, 0.4), kazanc(0.25)).connect(oyna.gain);
      ses('sawtooth', 100, t, 0.4).connect(oyna);
      ses('square', 50, t, 0.4).connect(oyna);
      dizi(oyna, suzgec('bandpass', 720, 1.1), kutu);
      dizi(oyna, suzgec('bandpass', 1900, 2.2), kazanc(0.6), kutu);
      cikis(dizi(kutu, zarf(t, [[0.006, 0.2], [0.3, 0.17], [0.33, 0]])), 0.55, -0.12);
      sesler.tik(t);
    },
    tik(t) {
      cikis(dizi(kaynak(beyaz, t, 0.05), suzgec('bandpass', 2600, 3), zarf(t, [[0.001, 0.4], [0.014, 0]])), 0.3);
      cikis(dizi(ses('sine', 310, t, 0.05), zarf(t, [[0.002, 0.09], [0.03, 0]])), 0.2);
    },
    /** Emaye plakanın dönüp oturması. */
    plaka(t) {
      [[1240, 0.05, 0.2], [1985, 0.035, 0.15], [3120, 0.02, 0.09]].forEach(([f, v, s]) =>
        cikis(dizi(ses('sine', f * rasgele(0.985, 1.015), t, s + 0.05), zarf(t, [[0.001, v], [s, 0]])), 0.5, 0.35));
      cikis(dizi(kaynak(beyaz, t, 0.05), suzgec('bandpass', 1500, 1.6), zarf(t, [[0.001, 0.22], [0.02, 0]])), 0.4, 0.35);
    },
    /** Şalter: tok bir vuruş, ardından düşen şebeke sesi. */
    kesinti(t) {
      cikis(dizi(kaynak(kahve, t, 0.3), suzgec('lowpass', 260), zarf(t, [[0.004, 1.9], [0.22, 0]])), 0.7);
      const o = ses('sawtooth', 100, t, 2.4);
      o.frequency.exponentialRampToValueAtTime(24, t + 2.2);
      cikis(dizi(o, suzgec('lowpass', 420), zarf(t, [[0.02, 0.13], [0.6, 0.09], [2.3, 0]])), 0.5);
    },
    /** Apartman kapısı: dil, paslı menteşe, arkadan kapanış. */
    kapi(t) {
      [0, 0.09].forEach((s, i) => cikis(dizi(kaynak(beyaz, t + s, 0.08), suzgec('bandpass', 900 + i * 700, 2.4), zarf(t + s, [[0.001, 0.5], [0.045, 0]])), 0.7));
      const b = t + 0.25;
      const o = ses('sawtooth', 70, b, 1.7);
      for (let s = 0; s < 1.6; s += 0.07) o.frequency.linearRampToValueAtTime(rasgele(58, 96) + s * 34, b + s + 0.06);
      const govde = kazanc(1);
      [[430, 7, 0.9], [1080, 9, 0.6], [2240, 10, 0.25]].forEach(([f, q, v]) => dizi(o, suzgec('bandpass', f, q), kazanc(v), govde));
      cikis(dizi(govde, zarf(b, [[0.12, 0.2], [0.7, 0.13], [1.1, 0.2], [1.6, 0]])), 0.8);
      cikis(dizi(kaynak(kahve, b + 1.2, 0.5), suzgec('lowpass', 190), zarf(b + 1.2, [[0.02, 1.4], [0.4, 0]])), 0.8);
    },
  };

  const haber = () => dinleyenler.forEach((f) => f());

  function sakla(v) {
    try {
      localStorage.setItem(TERCIH, v ? '1' : '0');
    } catch {
      // tercih yalnız bu sekmede yaşar
    }
  }
  function istenmis() {
    try {
      return localStorage.getItem(TERCIH) === '1';
    } catch {
      return false;
    }
  }

  function calistir() {
    if (!ac) kur();
    acik = true;
    ac.resume();
    yerlestir(0.6);
    ana.gain.cancelScheduledValues(ac.currentTime);
    ana.gain.setTargetAtTime(0.9, ac.currentTime, 0.5);
    haber();
  }
  function sustur() {
    acik = false;
    ana.gain.cancelScheduledValues(ac.currentTime);
    ana.gain.setTargetAtTime(0, ac.currentTime, 0.12);
    setTimeout(() => { if (!acik) ac.suspend(); }, 700);
    haber();
  }

  return {
    acikMi: () => acik,
    dinle(f) {
      dinleyenler.add(f);
      return () => dinleyenler.delete(f);
    },
    degistir() {
      if (acik) sustur();
      else calistir();
      sakla(acik);
    },
    ortam(ad) {
      if (ortamAdi === ad) return;
      ortamAdi = ad;
      if (acik) yerlestir();
    },
    /** Aynı ses üst üste binmesin diye her birinin en az arası vardır. */
    cal(ad, ara = 0.1, ...ek) {
      if (!acik || document.hidden) return;
      const t = ac.currentTime + 0.01;
      if (t - (son[ad] ?? -9) < ara) return;
      son[ad] = t;
      sesler[ad](t, ...ek);
    },
    bagla() {
      const gizle = () => {
        if (!ac || !acik) return;
        if (document.hidden) ac.suspend();
        else ac.resume();
      };
      // Tarayıcı sesi ancak bir dokunuşla başlatır; geçen sefer açık bırakan ilk dokunuşta duyar.
      const ilk = (e) => {
        birak();
        if (!acik && !e.target.closest?.('.mo-ses')) calistir();
      };
      const birak = () => {
        window.removeEventListener('pointerup', ilk);
        window.removeEventListener('keydown', ilk);
      };
      document.addEventListener('visibilitychange', gizle);
      if (istenmis()) {
        window.addEventListener('pointerup', ilk);
        window.addEventListener('keydown', ilk);
      }
      return () => {
        birak();
        document.removeEventListener('visibilitychange', gizle);
        ac?.suspend();
      };
    },
  };
}
