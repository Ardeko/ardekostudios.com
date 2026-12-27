export const KOK = '/games/metropol-omega/';

export const sinirla = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const karis = (a, b, t) => a + (b - a) * t;

/** v, a'dan b'ye giderken 0'dan 1'e yumuşak geçiş. */
export function yumusak(a, b, v) {
  const t = sinirla((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** a-b arasında açılır, c-d arasında kapanır. */
export const pencere = (v, a, b, c, d) => yumusak(a, b, v) * (1 - yumusak(c, d, v));

// Kaydırırken her karede çalışır: değişmeyen değer DOM'a bir daha yazılmaz.
const yazilan = new WeakMap();
export function yaz(el, ad, deger) {
  if (!el) return;
  let son = yazilan.get(el);
  if (!son) yazilan.set(el, (son = {}));
  const metin = typeof deger === 'number' ? String(Math.round(deger * 1000) / 1000) : deger;
  if (son[ad] === metin) return;
  son[ad] = metin;
  if (ad.startsWith('--')) el.style.setProperty(ad, metin);
  else el.style[ad] = metin;
}

/** Saydamlık sıfıra inince öğe çizimden de çıkar. */
export function belirt(el, deger) {
  if (!el) return;
  yaz(el, 'opacity', deger);
  yaz(el, 'visibility', deger > 0.002 ? 'inherit' : 'hidden');
}

export function ac(el, acik) {
  if (el && el.hasAttribute('data-acik') !== acik) el.toggleAttribute('data-acik', acik);
}

/** data-src / data-srcset taşıyan görselleri yalnız gerektiğinde indirir. */
export function gorselYukle(kap) {
  if (!kap || kap.dataset.yuklendi) return Promise.resolve();
  kap.dataset.yuklendi = '1';
  const isler = [];
  kap.querySelectorAll('source[data-srcset]').forEach((s) => { s.srcset = s.dataset.srcset; });
  kap.querySelectorAll('img[data-src]').forEach((g) => {
    g.src = g.dataset.src;
    isler.push(g.decode().catch(() => {}));
  });
  return Promise.all(isler);
}
