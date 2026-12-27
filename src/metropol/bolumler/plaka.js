import { belirt, yaz } from './arac';

const TUR = 1050;
/** İki vidanın arasındaki eksende tam tur; biraz fazla döner, sallanıp oturur. */
const egri = (t) => (t < 0.72 ? 372 * (1 - (1 - t / 0.72) ** 2.4) : 360 + 12 * Math.exp(-(t - 0.72) * 13) * Math.cos((t - 0.72) * 34));

/** Emaye kapı numarası. Kat değişince bir tur döner, yine 17 yazar. */
export function emayeKur({ azalt, ses }) {
  let kap = null;
  let levha;
  let kare = 0;
  let bas = 0;

  function goster(aci) {
    const mutlak = ((aci % 360) + 360) % 360;
    const arka = mutlak > 90 && mutlak < 270;
    if (levha.hasAttribute('data-arka') !== arka) levha.toggleAttribute('data-arka', arka);
    yaz(levha, 'transform', `rotateX(${aci.toFixed(2)}deg)`);
    yaz(levha, '--golge', Math.abs(Math.sin((aci * Math.PI) / 180)));
  }

  function don(an) {
    const t = (an - bas) / TUR;
    goster(t < 1 ? egri(t) : 0);
    kare = t < 1 ? requestAnimationFrame(don) : 0;
  }

  return {
    bagla(el) {
      kap = el;
      levha = el.querySelector('.mo-emaye-levha');
      return () => {
        cancelAnimationFrame(kare);
        kare = 0;
        kap = null;
      };
    },
    tur() {
      if (!kap || kare) return;
      ses.cal('plaka', 0.5);
      if (azalt) return;
      bas = performance.now();
      kare = requestAnimationFrame(don);
    },
    gorun(v) { belirt(kap, v); },
    isik(v) { yaz(kap, '--isik', v); },
  };
}
