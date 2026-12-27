// Sahnenin sayıları: kadraj, şimşeğin zarfı, kesintinin ilerleyişi. DOM ve WebGL bilmez.

export const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const gecis = (a, b, x) => { const t = kis((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const PLAKA = 16 / 9;
// Kırpma payının dağılımı. Sayfadaki yedek görselin object-position değerleriyle aynı kalmalı,
// yoksa tuval onun yerini alırken manzara kayar.
const KONUM = { g: [0.5, 0.61], m: [0.45, 0.61] };

/** Görünmesi gereken aralık dışarı taşıyorsa pencere ancak o kadar kayar. */
const yerlestir = (boy, alt, ust, konum, [a, b]) => {
  const yer = alt + (ust - alt - boy) * konum;
  return kis(boy < b - a ? (a + b - boy) / 2 : kis(yer, b - boy, a), alt, ust - boy);
};

/**
 * `object-fit: cover` karşılığı: plakanın görünen penceresi, yüzde olarak.
 * Çok geniş ya da çok dar ekranda o şey ile Kız Kulesi'ni içeride tutar.
 */
export function kadraj(oran, { ad, kes: [k0, k1] }, { cisim, kule }) {
  const g = k1 - k0;
  const plaka = g * PLAKA;
  const en = oran > plaka ? g : oran / PLAKA;
  const boy = oran > plaka ? plaka / oran : 1;
  const orta = (cisim[0] + cisim[2]) / 2;
  return {
    x: yerlestir(en, k0, k1, KONUM[ad][0], [orta - 0.08, kule[0] + 0.035]),
    y: yerlestir(boy, 0, 1, KONUM[ad][1], [cisim[1] - 0.03, kule[1] + 0.03]),
    en,
    boy,
  };
}

/** Pencereyi bir noktaya doğru yaklaştırır; nokta ekrandaki yerinde kalır. */
export function yaklas(k, [fx, fy], z) {
  return { x: fx + (k.x - fx) / z, y: fy + (k.y - fy) / z, en: k.en / z, boy: k.boy / z };
}

const VURUS = 0.06;
export const SIMSEK_SURESI = 1.1;

/** Asıl vuruş 60 ms'de doğar; ikincisi sönerken gelen zayıf bir kabarma, ayrı bir parlama sayılmaz. */
export function simsek(t) {
  if (t <= 0 || t >= SIMSEK_SURESI) return [0, 0];
  const son = 1 - gecis(0.75, SIMSEK_SURESI, t);
  const bir = t < VURUS ? gecis(0, VURUS, t) : 0.62 * Math.exp(-(t - VURUS) / 0.07) + 0.38 * Math.exp(-(t - VURUS) / 0.30);
  const s = t - 0.17;
  const iki = s <= 0 ? 0 : gecis(0, 0.07, s) * 0.42 * Math.exp(-s / 0.24);
  return [bir * son, iki * son];
}

export const YUMUSAK_SURE = 3.4;
/** Azaltılmış hareket: çakma yok, bulut yavaşça aydınlanıp söner. */
export function yumusak(t) {
  if (t <= 0 || t >= YUMUSAK_SURE) return 0;
  return 0.5 * gecis(0, 1.2, t) * (1 - gecis(1.5, YUMUSAK_SURE, t));
}

/** Kız Kulesi: iki kısa düşüş, sonra karanlık. */
export function kuleTitremesi(t) {
  if (t < 0.07) return 1 - 0.65 * gecis(0, 0.07, t);
  if (t < 0.18) return 0.35 + 0.6 * gecis(0.07, 0.18, t);
  if (t < 0.42) return 0.95;
  if (t < 0.50) return 0.95 - 0.5 * gecis(0.42, 0.50, t);
  return 0.45 * (1 - gecis(0.54, 0.80, t));
}

/** Son karartma: gözün alıştığı gibi değil, objektif kapanır gibi. Duraklarla iner, sonda sıfırdır. */
export function pozlama(p) {
  const t = kis((p - 0.92) / 0.08);
  return t <= 0 ? 1 : Math.pow(2, -7.5 * t * (0.35 + 0.65 * t)) * (1 - gecis(0.82, 1, t));
}
