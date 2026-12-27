// Oturum boyunca hatırlananlar. Depolama kapalıysa (gizli sekme) yalnız bellekte yaşar.
const ANAHTAR = 'metropol-omega';
const ILK = {
  kapanis: false, // kapanışa bir kez ulaştı: açılış bundan sonra karanlık
};

function oku() {
  try {
    return { ...ILK, ...JSON.parse(sessionStorage.getItem(ANAHTAR)) };
  } catch {
    return { ...ILK };
  }
}

export function hafizaKur() {
  let durum = oku();
  const dinleyenler = new Set();

  function yaz(ad, deger) {
    if (durum[ad] === deger) return;
    durum = { ...durum, [ad]: deger };
    try {
      sessionStorage.setItem(ANAHTAR, JSON.stringify(durum));
    } catch {
      // bu oturumda bellekteki yeter
    }
    dinleyenler.forEach((f) => f(ad, deger));
  }

  return {
    al: (ad) => durum[ad],
    yaz,
    dinle(f) {
      dinleyenler.add(f);
      return () => dinleyenler.delete(f);
    },
  };
}
