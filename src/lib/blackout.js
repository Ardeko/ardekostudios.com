/* Elektrik kesintisi. Altta ışıkları yanan şehir durur; bu tuval karanlık kareyi yalnız ışığı
   sönmüş semtlerde gösterir. Semtler soldan sağa sırayla, en son Kız Kulesi söner; seviye geri
   çekilirse ışıklar aynı sırayla geri gelir. Neresi şehir, su ya da kule `harita`dan okunur. */
const DISTRICTS = 14;
const PACE = 3; // saniyede sönen semt; geride kalındıkça hızlanır

/** Son adım: bütün semtler ve ardından kule. */
const STEPS = DISTRICTS + 1;

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const load = async (src) => {
  const img = new Image();
  img.fetchPriority = 'low';
  img.src = src;
  await img.decode();
  return img;
};

/* Her pikselin ne zaman söneceği. Gök ve su geniş, yumuşak bir geçişle kararır; şehirde her
   semt küçük adalara bölünür ve adalar birbiri ardına söner. */
function survey(map, w, h, water) {
  const ctx = surface(w, h).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(map, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const order = new Float32Array(w * h);
  const city = new Float32Array(w * h);
  const tower = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const v = y / h;
    const shore = smooth(water - 0.1, water - 0.07, v);
    for (let x = 0; x < w; x++, i++) {
      const k = (x / w + 0.01 * Math.sin(v * 74)) * DISTRICTS;
      city[i] = shore * (1 - data[i * 4 + 1] / 255);
      tower[i] = smooth(0.86, 0.97, data[i * 4] / 255);
      order[i] = Math.floor(k) + 0.1 + 0.78 * hash(Math.floor(k * 6), Math.floor(v * 52));
    }
  }
  return { order, city, tower };
}

/* Karanlık çekimde karşı kıyının nokta ışıkları yanık kalmış. Ufuk şeridinde önce komşuların en
   koyusu, sonra en açığı alınır: noktalar silinir, tepeler ve köprü yerinde kalır. */
function nightPlate(dark, w, h, water) {
  const plate = surface(w, h);
  const ctx = plate.getContext('2d');
  ctx.drawImage(dark, 0, 0, w, h);
  const top = Math.round((water - 0.064) * h);
  const strip = surface(w, Math.round(0.08 * h));
  const s = strip.getContext('2d');
  s.drawImage(plate, 0, -top);
  for (const [mode, side] of [['darken', 1], ['lighten', -1]]) {
    s.globalCompositeOperation = mode;
    for (let d = 1; d <= Math.max(2, h / 240); d *= 2) {
      s.drawImage(strip, d * side, 0);
      s.drawImage(strip, 0, d * side);
    }
  }
  ctx.drawImage(strip, 0, top);
  return plate;
}

export async function createBlackout(canvas, { base, water, onStep }) {
  const [dark, map] = await Promise.all([load(`${base}-karanlik.webp`), load(`${base}-harita.webp`)]);
  const mask = surface(Math.round(map.width * 0.4), Math.round(map.height * 0.4));
  const { order, city, tower } = survey(map, mask.width, mask.height, water);
  const maskCtx = mask.getContext('2d');
  const pixels = maskCtx.createImageData(mask.width, mask.height);
  const ctx = canvas.getContext('2d');
  let plate, level = 0, target = 0, frame = 0, clock = 0;

  function paint() {
    if (!plate) return;
    const reach = Math.min(1, level / DISTRICTS) * 1.4;
    const lamp = smooth(DISTRICTS + 0.2, STEPS, level);
    for (let x = 0; x < mask.width; x++) {
      const wide = smooth(0, 0.4, reach - x / mask.width);
      for (let i = x; i < order.length; i += mask.width) {
        const block = clamp((level - order[i]) * 9);
        const land = wide + (block - wide) * city[i];
        pixels.data[i * 4 + 3] = 255 * (land + (lamp - land) * tower[i]);
      }
    }
    maskCtx.putImageData(pixels, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(plate, 0, 0);
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - clock) / 1000);
    clock = now;
    const gap = target - level;
    const step = (PACE + Math.abs(gap) * 2) * dt;
    level = Math.abs(gap) <= step ? target : level + Math.sign(gap) * step;
    paint();
    onStep?.(level);
    frame = level === target ? 0 : requestAnimationFrame(tick);
  }

  function resize() {
    const w = Math.min(dark.width, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (!w || w === canvas.width) return;
    canvas.width = w;
    canvas.height = Math.round((w * dark.height) / dark.width);
    plate = nightPlate(dark, canvas.width, canvas.height, water);
    paint();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    /** 0: bütün ışıklar yanık, 1: şehir karanlık. `jump` geçişi atlar. */
    set(progress, jump) {
      target = Math.round(clamp(progress) * STEPS);
      if (jump) level = target;
      if (!frame && (jump || level !== target)) {
        clock = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
