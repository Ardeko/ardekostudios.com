import { ac, karis, sinirla, yaz, yumusak } from './arac';

const ADIM = 9; // bir kattaki adım sayısı
const INIS = [0.36, 0.78]; // apartman yolunun inişe ayrılan parçası
// Kaydırmanın başlattığı, sonra kendi hızında yürüyen olaylar: [giderken, dönerken] saniye.
const SURE = { kesinti: [2.8, 0.9], lamba: [2.4, 0.5], donus: [1.9, 1.3] };
const DONUS = 0.42; // Boğaz'a dönüşün en karanlık anı: apartman gider, kıyı gelir
const SABIR = 1.8; // karanlıkta bina bundan çok beklenmez, görsellerle başlanır (sn)
const TUTMA = 1.2; // bina kurulurken kesinti en çok bu kadar bekler (sn)

/** Kesintinin manzaradaki yolu: ışıklar semt semt söner, kule titreyip gider, sonra göz kararır. */
const sahilYolu = (k) => (k < 0.55 ? karis(0.5, 0.86, k / 0.55) : k < 0.8 ? karis(0.86, 0.92, (k - 0.55) / 0.25) : karis(0.92, 1, (k - 0.8) / 0.2));

/**
 * Sayfanın kurgusu: kaydırma saatini sahnelere, yazılara, plakaya ve sese çevirir.
 * Yerleşim okumaz, yalnız değişen değeri yazar. Kendi döngüsü yalnız zamanla yürüyen bir olay sürerken çalışır.
 */
export function kurguKur({ emaye, hafiza, sahne, ses }) {
  const z = { kesinti: 0, lamba: 0, donus: 0 };
  const hedef = { kesinti: 0, lamba: 0, donus: 0 };
  const tetik = { kesinti: false, donus: false };
  let kok = null;
  let o = null;
  let bloklar = [];
  let ogeler = {};
  let son = {};
  let sonY = null;
  let adimNo = -1;
  let bekleme = 0;
  let tutma = 0;
  let raf = 0;
  let sonAn = 0;

  /** Eşik ileri doğru geçildiyse true. */
  const gecti = (ad, v, esik) => {
    const once = son[ad];
    son[ad] = v;
    return once !== undefined && once < esik && v >= esik;
  };

  function yuru(t) {
    const n = t > 0 && t < 1 ? Math.floor(t * ADIM) : -1;
    if (n !== adimNo && n >= 0) ses.cal('basamak', 0.24);
    adimNo = n;
  }

  const kararti = () => z.kesinti === 1 && z.lamba === 0 && o.p('apartman') >= 0 && sahne.bina.bekleniyor() && bekleme < SABIR;
  const surer = () => Object.keys(z).some((ad) => z[ad] !== hedef[ad]) || kararti();

  /** Kaydırmanın istediği hal. Geri dönerken önce lamba söner, sonra şehir yanar. */
  function niyet() {
    const sahil = o.p('sahil');
    const ekip = o.p('ekip');
    if (sahil > 0.66) tetik.kesinti = true;
    else if (sahil < 0.5) tetik.kesinti = false;
    if (ekip > 1.5) tetik.donus = true;
    else if (ekip < 1.38) tetik.donus = false;
    if (o.gir('goruntuler') > 0.9) {
      z.kesinti = 1;
      z.lamba = 1;
    }
    hedef.donus = tetik.donus ? 1 : 0;

    // Bağlantıyla ya da düğmeyle uzağa atlayan, aradaki olayları seyretmez.
    if (sonY === null || Math.abs(o.y - sonY) > 1.5 * o.svh) {
      z.donus = hedef.donus;
      if (!tetik.kesinti) {
        z.kesinti = 0;
        z.lamba = 0;
      }
    }
    sonY = o.y;

    if (z.kesinti < 1) bekleme = 0;
    hedef.lamba = o.p('apartman') >= 0 && z.kesinti === 1 && !kararti() ? 1 : 0;
    hedef.kesinti = tetik.kesinti || z.lamba > 0 ? 1 : 0;
  }

  /** Ziyaretçi ilerideyse olay da hızlanır; hikâye kaydırmanın gerisinde kalmaz. */
  function hizi(ad) {
    if (ad === 'donus') return o.gir('durum') > 0.95 || o.p('ekip') < 1 ? 1.8 : 1;
    return o.p('apartman') > 0.1 || o.p('sahil') < 0.1 ? 2.6 : 1;
  }

  function yurut(dt) {
    if (z.kesinti === 0 && hedef.kesinti === 1 && sahne.bina.bekleniyor() && tutma < TUTMA) {
      tutma += dt;
      return;
    }
    if (kararti()) bekleme += dt;
    Object.keys(z).forEach((ad) => {
      const fark = hedef[ad] - z[ad];
      const adim = (dt * hizi(ad)) / SURE[ad][fark > 0 ? 0 : 1];
      z[ad] = Math.abs(fark) <= adim ? hedef[ad] : z[ad] + Math.sign(fark) * adim;
    });
  }

  function tik(an) {
    raf = 0;
    if (!kok) return;
    yurut(Math.min(0.05, (an - sonAn) / 1000));
    sonAn = an;
    niyet();
    ciz();
    if (surer()) raf = requestAnimationFrame(tik);
  }

  /** Hangi sahne, ne kadar karanlık: başta ve sonda Boğaz, arada apartman. Yer değiştirme hep karanlıkta ya da perdenin altında. */
  function sahneleriSur({ sahil, ap, ekip, ortulen, inen, icerde, karanlikHal }) {
    let ad = 'sahil';
    let karanlik;
    if (z.donus > DONUS) {
      sahne.sahil.hal('kapanis');
      sahne.sahil.ilerle(0.5 * sinirla(o.gir('durum') - 0.5));
      karanlik = 1 - yumusak(DONUS, 1, z.donus);
    } else if (ekip > 0) {
      ad = 'bina';
      sahne.bina.ilerle('diyafon', ekip / 0.7);
      karanlik = Math.max(1 - yumusak(0, 0.45, ekip), yumusak(0, DONUS, z.donus));
    } else if (icerde) {
      ad = 'bina';
      if (ap < INIS[0]) sahne.bina.ilerle('kapi', z.lamba);
      else sahne.bina.ilerle('inis1', inen);
      karanlik = Math.max(1 - yumusak(0, 0.4, z.lamba), 0.85 * yumusak(0.25, 1, ortulen));
    } else {
      sahne.sahil.hal(karanlikHal ? 'kapanis' : 'acilis');
      sahne.sahil.ilerle(z.kesinti > 0 ? sahilYolu(z.kesinti) : 0.5 * sinirla(sahil / 0.66));
      karanlik = yumusak(0.94, 1, z.kesinti);
    }
    sahne.goster(o.orter('goruntuler') ? null : ad);
    sahne.karart(karanlik);
    if (sahil > 0.02) {
      sahne.yak();
      sahne.bina.yukle();
    }
    if (ekip > 0.3) sahne.sahil.hal('kapanis'); // kapanışın görselleri önceden insin
    return ad;
  }

  function ortam({ ekip, ortulen, icerde, karanlikHal }) {
    if (z.donus > DONUS) return 'bogaz';
    if (ekip > 0.4) return 'merdiven';
    if (ortulen > 0.6) return 'sokak';
    if (icerde) return 'merdiven';
    return z.kesinti > 0.4 || karanlikHal ? 'karanlik' : 'sahil';
  }

  function ciz() {
    const ap = o.p('apartman');
    const h = {
      sahil: o.p('sahil'),
      ap,
      ekip: o.p('ekip'),
      ortulen: o.gir('goruntuler'),
      inen: sinirla((ap - INIS[0]) / (INIS[1] - INIS[0])),
      icerde: z.lamba > 0 || (z.kesinti === 1 && ap >= 0),
      karanlikHal: hafiza.al('kapanis'),
    };
    const ad = sahneleriSur(h);
    const varis = z.lamba > 0.04 && sahne.bina.vardi(h.inen);

    // Yazılar
    const sart = { apartman: z.lamba > 0.04, varis, ekip: z.donus < 0.04, durum: z.donus > 0.6 };
    bloklar.forEach((b) => {
      const v = o.p(b.bolum);
      ac(b.el, sart[b.sart] && v >= b.a && v <= b.b);
    });
    ac(ogeler.durum, sart.durum);
    yaz(ogeler.giris, 'opacity', 1 - yumusak(0.06, 0.42, h.sahil));
    ac(ogeler.anons, !h.karanlikHal && h.sahil > 0.34 && z.kesinti < 0.4);
    ac(ogeler.saat, z.kesinti > 0.05 && z.lamba === 0);
    ogeler.saat.toggleAttribute('data-ileri', h.karanlikHal || z.kesinti > 0.38);
    ogeler.saat.toggleAttribute('data-kopuk', h.karanlikHal || z.kesinti > 0.5);

    // Elektrik gidince üst şerit de söner, lambanın ışığıyla döner.
    yaz(ogeler.serit, '--isik', h.karanlikHal ? 1 : 1 - 0.8 * yumusak(0.1, 0.7, z.kesinti) * (1 - yumusak(0.2, 0.8, z.lamba)));
    ogeler.serit.toggleAttribute('data-koyu', (h.ortulen > 1.004 && h.ekip < 0.92) || o.y > o.yer('durum').ust + 6);
    yaz(ogeler.goruntuler, '--ust', yumusak(0, 0.2, h.ortulen));
    yaz(ogeler.goruntuler, '--alt', 1 - yumusak(0.7, 1, h.ekip));

    // Kat değişir, numara değişmez.
    emaye.gorun(yumusak(0.5, 1, z.lamba) * (1 - yumusak(0.35, 0.8, h.ortulen)));
    emaye.isik((ap * 1.7 + 0.2) % 1);
    if (gecti('varis', varis ? 1 : 0, 1)) emaye.tur();

    if (gecti('kesinti', z.kesinti, 0.02) && !h.karanlikHal) ses.cal('kesinti', 3);
    if (gecti('lamba', z.lamba, 0.01)) ses.cal('kapi', 4);
    if (ad === 'bina' && h.ekip < 0) yuru(h.inen);
    if (gecti('donus', z.donus, DONUS + 0.1)) sahne.karsila();
    if (z.donus > 0.8 && o.gir('durum') > 0.7) hafiza.yaz('kapanis', true);
    ses.ortam(ortam(h));
  }

  return {
    bagla(el) {
      kok = el;
      son = {};
      sonY = null;
      bloklar = [...el.querySelectorAll('[data-blok]')].map((b) => ({ el: b, bolum: b.dataset.blok, sart: b.dataset.sart, a: Number(b.dataset.a), b: Number(b.dataset.b) }));
      const bul = (s) => el.querySelector(s);
      ogeler = { saat: bul('.mo-saat'), anons: bul('.mo-altyazi'), serit: bul('.mo-serit'), giris: bul('.mo-giris'), goruntuler: bul('#goruntuler'), durum: bul('#durum') };
      return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        kok = null;
      };
    },
    /** Odak kapalı bir yazının içine girerse o yazının bölümü. */
    yeri(oge) {
      const b = bloklar.find((k) => k.el.contains(oge));
      return b && !b.el.hasAttribute('data-acik') ? b.bolum : null;
    },
    kare(akis) {
      if (!kok) return;
      o = akis;
      niyet();
      ciz();
      if (!raf && surer()) {
        sonAn = performance.now();
        raf = requestAnimationFrame(tik);
      }
    },
    /** Kaydırma dışında bir şey değişti (bina geldi, kamera öteki kata vardı). */
    yenile() {
      if (kok && o) ciz();
    },
  };
}
