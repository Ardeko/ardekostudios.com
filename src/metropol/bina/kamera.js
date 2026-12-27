// Kamera. `kapi` ve `inis1` tek bir çizgidir, `diyafon` ayrı durur.
// Yön derece: 0 = -Z, artı sağa. Kapının önündeki kadrajlar duvardaki bir dikdörtgene göre
// çözülür; ekran oranı ne olursa olsun numara, lamba ve isimlikler yerinde kalır.

/** Çekimlerin g eksenindeki başlangıcı. Aradaki boşluk diyafonun ayrı durduğunu gösterir. */
export const BASLANGIC = { kapi: 0, inis1: 1, diyafon: 3 };

const sinirla = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const yumus = (a, b, x) => {
  const t = sinirla((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const kar = (a, b, t) => a + (b - a) * t;
const ALAN = ['x', 'y', 'z', 'h', 'p', 'ta'];

// İnişin durakları: [yol noktası ya da konum, yön, eğim]. Yol noktaları modelle gelir.
const INIS = [
  [[0.05, 1.53, 1.4], -20, -2],
  [[0.5, 1.57, 1.43], 12, -8],
  [10, 36, -17],
  [13, 45, -25],
  [17, 46, -28],
  [21, 46, -24],
  [25, 44, -26],
  [27, 34, -30],
  [[4.78, -0.25, -2.36], -8, -40],
  [[4.98, -0.27, -2.72], -60, -45],
  [[4.95, -0.27, -3.0], -96, -42],
  [[4.72, -0.27, -3.18], -118, -37],
  [[4.42, -0.27, -3.2], -127, -34],
  [34, -131, -32],
  [37, -132, -28],
  [41, -129, -23],
  [43, -119, -18],
  [46, -102, -11],
  [49, -84, -4],
  [[0.5, -1.97, 0.25], -68, 0],
  [[0.05, -2.03, 0.75], -54, 1],
];
const ORNEK = 256;

export function pozYap() {
  return { x: 0, y: 0, z: 0, h: 0, p: 0, ta: 0.5, ox: 0, oy: 0, d: 1, lamba: 1, fener: 0, plaka: 0, merdiven: 0, fh: 0, fp: 0 };
}

export function kameraKur(J, { sakin = false } = {}) {
  const H = J.storeyHeight;
  const N = J.plate.normal;
  const P = J.plate.center;
  const ADIM = H / J.stepsPerStorey;
  const ONDEN = (Math.atan2(-N[0], N[2]) * 180) / Math.PI;

  /**
   * Duvara dik bakış: [u0, u1] x [y0, y1] dikdörtgeni ekranın [e0, e1] x [f0, f1] alanına sığar.
   * u kapının ortasından sağa, y döşemeden yukarı, ölçü metre; ekran alanı sol üstten 0..1.
   * on: imleç kamerayı kaydırırken yerinde kalacak düzlemin duvardan uzaklığı.
   */
  function onden(o, { u, d, y, kutu: [u0, u1, y0, y1], ekran: [e0, e1, f0, f1], pay = 1, on = 0 }, oran) {
    o.x = P[0] + N[2] * u + N[0] * d;
    o.y = y;
    o.z = P[2] - N[0] * u + N[2] * d;
    o.h = o.fh = ONDEN;
    o.p = o.fp = 0;
    o.d = d - on;
    const boy = Math.max((y1 - y0) / (f1 - f0), (u1 - u0) / (e1 - e0) / oran) * pay;
    o.ta = boy / 2 / d;
    // Mercek kayması: kutunun ortası ekran alanının ortasına
    o.ox = ((u0 + u1) / 2 - u) / ((boy * oran) / 2) - (e0 + e1 - 1);
    o.oy = ((y0 + y1) / 2 - y) / (boy / 2) - (1 - f0 - f1);
    return o;
  }

  // Yatay ekranda sol üçte bir, dik ekranda alt üçte bir yazıya kalır. Alttaki kapı bir adım daha yakın.
  const kapi = (o, t, oran, kat) => {
    const dik = oran < 1;
    onden(o, {
      u: 0.32,
      d: kar(3.42, dik ? 2.9 : 2.5, t),
      y: 1.5,
      kutu: dik ? [-0.5, 1.24, 0.3, 2.45] : [-0.62, 1.3, kat ? 0.42 : 0.32, 2.46],
      ekran: dik ? [0.03, 0.97, 0.14, 0.62] : [0.3, 0.92, 0.09, 0.95],
      pay: kar(1.3, 1, t),
    }, oran);
    o.y -= H * kat;
    return o;
  };

  // İniş: duraklardan geçen eğri, dönüşe ve yola eşit süre düşecek biçimde yeniden örneklenir
  const K = kapi(pozYap(), 1, 1.6, 0);
  const uc = (kat) => [K.x, K.y - H * kat, K.z, ONDEN, 0];
  const durak = [uc(0), ...INIS.map(([k, h, p]) => [...(typeof k === 'number' ? J.path.points[k].p : k), h, p]), uc(1)];
  const egri = (dizi, n, i, f, c) => {
    const al = (q) => dizi[sinirla(q, 0, n - 1)][c];
    const [a, b, d, e] = [al(i - 1), al(i), al(i + 1), al(i + 2)];
    return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f);
  };
  const sik = Array.from({ length: 1201 }, (_, k) => {
    const q = (k / 1200) * (durak.length - 1);
    const i = Math.min(durak.length - 2, Math.floor(q));
    return [0, 1, 2, 3, 4].map((c) => egri(durak, durak.length, i, q - i, c));
  });
  const yuk = [0];
  for (let k = 1; k < sik.length; k++) {
    const [a, b] = [sik[k - 1], sik[k]];
    yuk.push(yuk[k - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + (Math.abs(a[3] - b[3]) + Math.abs(a[4] - b[4])) / 48);
  }
  let rota = [];
  for (let k = 0, j = 0; k <= ORNEK; k++) {
    const s = (k / ORNEK) * yuk[yuk.length - 1];
    while (j < yuk.length - 2 && yuk[j + 1] < s) j++;
    const f = (s - yuk[j]) / (yuk[j + 1] - yuk[j] || 1);
    rota.push(sik[j].map((v, c) => kar(v, sik[j + 1][c], f)));
  }
  // Köşeler yuvarlanır; uçlar kapının kadrajında sabit kalır
  for (let tur = 0; tur < 3; tur++) {
    rota = rota.map((_, k) => rota[0].map((__, c) => {
      const w = Math.min(7, k, ORNEK - k);
      let t = 0;
      for (let q = -w; q <= w; q++) t += rota[k + q][c];
      return t / (2 * w + 1);
    }));
  }
  const A = pozYap();
  function yuru(o, t) {
    const q = t * ORNEK;
    const i = Math.min(ORNEK - 1, Math.floor(q));
    ALAN.slice(0, 5).forEach((ad, c) => (o[ad] = egri(rota, ORNEK + 1, i, q - i, c)));
    if (!sakin) {
      // Basamak ritmi: eğim varken her basamakta küçük bir iniş
      const egim = sinirla(Math.abs(rota[Math.min(ORNEK, i + 3)][1] - rota[Math.max(0, i - 3)][1]) / 0.12);
      o.y += egim * 0.014 * Math.cos((o.y / ADIM) * Math.PI * 2);
    }
    return o;
  }

  function inis(t, o, oran) {
    // Baş ve son yumuşak, ortası sabit hız
    const s = kar(t, yumus(0, 1, t), 0.55);
    const alt = s < 0.5 ? 0 : 1;
    const w = yumus(0, 0.2, s) - yumus(0.82, 1, s);
    kapi(A, 1, oran, alt);
    // Fener dönüşlerde bakıştan önce gider
    yuru(o, Math.min(1, s + 0.03));
    [o.fh, o.fp] = [o.h, o.p - 9 * w];
    yuru(o, s);
    // Yol yatay ekrana göre çizilidir; uçları bu ekranın kapı kadrajına çekilir
    o.x += (A.x - K.x) * (1 - w);
    o.y += (A.y - K.y + H * alt) * (1 - w);
    o.z += (A.z - K.z) * (1 - w);
    // Dik ekranda yatay görüş daralmasın
    o.ta = kar(A.ta, Math.min(0.58 * Math.max(1, 0.95 / oran), 0.92), w);
    o.ox = A.ox * (1 - w);
    o.oy = A.oy * (1 - w);
    o.d = A.d;
    o.merdiven = w;
    o.plaka = yumus(0.8, 0.95, t);
    o.fener = yumus(0.03, 0.08, t) * (1 - 0.45 * o.plaka);
    return o;
  }

  return {
    H,
    /** g: çekimin başlangıcı + t. oran: ekranın eni / boyu. */
    poz(g, o, oran) {
      o.fener = o.plaka = o.merdiven = 0;
      o.lamba = 1;
      if (g >= BASLANGIC.diyafon) {
        // Yazılar belirdiğinde kadraj oturmuş olur
        const t = yumus(0, 0.85, g - BASLANGIC.diyafon);
        const dik = oran < 1;
        onden(o, {
          u: kar(1.02, 0.82, t),
          d: kar(1.2, 1, t),
          y: kar(1.3, 1.4, t),
          kutu: [0.69, 0.94, 0.98, 1.76],
          ekran: dik ? [0.1, 0.55, 0.3, 0.7] : [0.15, 0.4, 0.05, 0.95],
          pay: kar(1.16, 1, t),
          on: 0.03,
        }, oran);
        return o;
      }
      if (g > 1) return inis(sinirla(g - 1), o, oran);
      const t = sinirla(g);
      kapi(o, yumus(0, 1, t), oran, 0);
      // Karanlıktan lamba ışığına; ilk karede bile kapı seçilir
      o.lamba = kar(0.4, 1, yumus(0, 0.7, t));
      return o;
    },
    /** Azaltılmış harekette durulacak yerler: kapı, ara sahanlık, yine kapı, diyafon. */
    duraklar: [1, 1.62, 2, 4],
  };
}
