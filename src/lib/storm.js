/* Tek şimşek: 60 ms'de açılır, 1,1 sn'de söner. Kim çağırırsa çağırsın iki çakma arasında en az
   6 sn vardır; ışığa duyarlı ziyaretçi için bu sınır gevşetilmez. Son çakmanın zamanı bütün
   sahneler için ortaktır: slayt değişse de iki sahne birden görünse de aralık korunur. */
const RISE = 60;
const FALL = 1100;
const GAP = 6000;
let last = -Infinity;

/** `strike` çaktıysa true döner; erken çağrılırsa çakmayı ilk uygun ana bırakır. */
export function createStorm({ layers, every, onStrike }) {
  let timer = 0, running = false;

  const later = (delay) => {
    clearTimeout(timer);
    if (running) timer = setTimeout(strike, delay);
  };

  function strike() {
    if (!running) return false;
    const wait = last + GAP - performance.now();
    const lit = layers();
    // Işıklı kare daha inmediyse çakma boşa gitmesin.
    if (wait > 0 || lit.some((el) => el.complete === false)) {
      later(Math.max(wait, 300));
      return false;
    }
    last = performance.now();
    onStrike?.();
    for (const el of lit) {
      const rest = getComputedStyle(el).opacity;
      el.animate([
        { opacity: rest, easing: 'ease-out' },
        { opacity: 1, offset: RISE / (RISE + FALL), easing: 'cubic-bezier(.3,.05,.25,1)' },
        { opacity: rest },
      ], { duration: RISE + FALL });
    }
    if (every) later(every);
    return true;
  }

  return {
    strike,
    start(delay = 0) { if (!running) { running = true; later(Math.max(delay, last + GAP - performance.now())); } },
    stop() { running = false; clearTimeout(timer); },
  };
}

/** Eleman ekranda ve sekme öndeyken `run`, değilken `pause`. Dönen işlev gözlemi bitirir. */
export function whileVisible(el, run, pause, options) {
  let visible = false;
  const sync = () => (visible && !document.hidden ? run() : pause());
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= (options?.threshold || 0) && entry.isIntersecting;
    sync();
  }, options);
  observer.observe(el);
  document.addEventListener('visibilitychange', sync);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    pause();
  };
}
