/**
 * Sayfanın tek kaydırma saati. Bölümlerin yeri yalnız boyut değişince ölçülür;
 * kaydırırken yerleşim okunmaz, React'e dokunulmaz.
 */
export function akisKur() {
  const yerler = new Map(); // ad -> { ust, boy, yol }
  const dinleyenler = new Set();
  const o = {
    y: 0,
    svh: 1,
    ekran: 1,
    yer: (ad) => yerler.get(ad),
    /** Yapışkan bölümün ilerlemesi: 0 ekrana oturduğu an, 1 yolunun sonu. Sınırlanmaz. */
    p(ad) {
      const b = yerler.get(ad);
      return b?.yol ? (o.y - b.ust) / b.yol : o.gir(ad);
    },
    /** Üst kenarının yükselişi: 0 ekranın altında, 1 üstünde. */
    gir(ad) {
      const b = yerler.get(ad);
      return b ? (o.y - b.ust + o.svh) / o.svh : -1;
    },
    /** Alt kenarının yükselişi: 0 ekranın altında, 1 üstünde. */
    cik(ad) {
      const b = yerler.get(ad);
      return b ? (o.y - b.ust - b.boy + o.svh) / o.svh : -1;
    },
    /** Bölüm ekranı bütünüyle örtüyor mu? */
    orter(ad) {
      const b = yerler.get(ad);
      return !!b && o.y >= b.ust - 1 && o.y + o.ekran <= b.ust + b.boy + 1;
    },
  };

  function yay(y = window.scrollY) {
    o.y = y;
    dinleyenler.forEach((f) => f(o));
  }

  function olc(kok) {
    const y = window.scrollY;
    o.svh = kok.querySelector('.mo-olcu').offsetHeight || window.innerHeight;
    o.ekran = window.innerHeight;
    kok.querySelectorAll('[data-yer]').forEach((el) => {
      const r = el.getBoundingClientRect();
      yerler.set(el.dataset.yer, { ust: r.top + y, boy: r.height, yol: (Number(el.dataset.yol ?? 0) * o.svh) / 100 });
    });
    yay();
  }

  return {
    o,
    yay,
    olc,
    dinle(f) {
      dinleyenler.add(f);
      return () => dinleyenler.delete(f);
    },
  };
}
