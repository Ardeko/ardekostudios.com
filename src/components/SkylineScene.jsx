import { useSceneCanvas } from '../lib/useSceneCanvas';
import { A, L, V, G, T, Ts, span, hand, ORIGIN, CELL, COLS } from '../../assets-src/games/skyline/info.json';

const textures = ['sky', 'orb', 'cloud0', 'cloud1', 'far', 'bridge', 'ferry', 'mid',
  'galata', 'near', 'shops', 'coins', 'hero'];
const TAU = Math.PI * 2;
const reach = L * Math.sin(A);
const rise = L * Math.cos(A);
const vx = V / Math.SQRT2;
const dt = 2 * T / hand.length;
const mod = (x, n) => x - n * Math.floor(x / n);
const hash = i => mod(Math.sin(i * 71.13 + 2.7) * 45123.71, 1);

// Karelerle aynı fazda kalmak için oyundaki orta nokta integrali.
const step = 2 * A / 400;
const times = [0];
for (let i = 0; i < 400; i++) {
  const a = -A + (i + .5) * step;
  const speed = Math.sqrt(V * V + 2 * G * L * (Math.cos(a) - Math.cos(A)));
  times.push(times[i] + L * step / speed);
}

function path(time) {
  const n = Math.floor(time / T);
  const u = time - n * T;
  const ax = n * span + reach;
  if (u >= Ts) {
    const q = u - Ts;
    return { x: ax + reach + vx * q, y: -vx * q + G * q * q / 2, ax, u };
  }
  let lo = 0, hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= u) lo = mid;
    else hi = mid;
  }
  const a = -A + step * (lo + (u - times[lo]) / (times[hi] - times[lo]));
  return { x: ax + L * Math.sin(a), y: L * Math.cos(a) - rise, ax, u };
}

function star(c, x, y, r, points = 4, inner = .26) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI * i / points;
    const d = i % 2 ? r * inner : r;
    c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  c.closePath();
  c.fill();
}

function city(c, img, w, h, t, scroll, lift) {
  c.drawImage(img.sky, 0, 0, w, h + 18);
  c.fillStyle = '#fff8db';
  for (let i = 0; i < 86; i++) {
    const x = mod(hash(i) * 640 - scroll * .018, 640);
    if (x > w + 3) continue;
    const y = hash(i + 97) * 106;
    c.globalAlpha = .58 + .36 * Math.sin(t * 2.5 + i * 43);
    if (i % 7) c.fillRect(x, y, 1.2, 1.2);
    else star(c, x, y, 2.6);
  }
  c.globalAlpha = 1;
  const moon = w * (.41 + .16 * Math.sin(t * .25));
  c.drawImage(img.orb, moon - 112, -29 + lift * .05, 224, 224);

  function repeat(image, start, period, y, width, height) {
    for (let x = mod(start + width, period) - width; x < w; x += period) {
      c.drawImage(image, x, y, width, height);
    }
  }
  c.globalAlpha = .6;
  repeat(img.cloud0, w * .72 - scroll * .06 - t * 5, 398, 18 + lift * .12, 131, 45);
  repeat(img.cloud1, -22 - scroll * .075 - t * 3, 354, 56 + lift * .12, 94, 38);
  c.globalAlpha = 1;

  const sea = 125 + lift * .35;
  // Katmanların ölçekleri farklı, kamera hızları oyundaki sırayı koruyor.
  repeat(img.far, -scroll * .14, 428, sea - 79, 429, 147);
  repeat(img.bridge, w * .4 - 190 - scroll * .17, 616, sea - 71, 380, 89);
  repeat(img.ferry, w * .58 - scroll * .21 + t * 11, 524, sea - 5 + Math.sin(t * 2), 39, 17);
  repeat(img.mid, w * .4 - 112 - scroll * .28, 456, 24 + lift * .6, 457, 157);
  repeat(img.galata, w * .87 - 24 - scroll * .34, 582, 37 + lift * .7, 49, 156);
  repeat(img.near, -scroll * .48, 480, 109 + lift, 481, 115);
  c.fillStyle = 'rgba(35,44,96,.17)';
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(35,44,96,.13)';
  c.fillRect(0, sea, w, h - sea);
}

// Antenler salınımın en alçak kısmının dışında kalsın.
const roofs = [135, 147, 140, 153, 136, 142, 148, 138];
function shops(c, atlas, left, right, lift) {
  for (let n = Math.floor(left / span); n <= Math.ceil(right / span); n++) {
    for (let j = 0; j < 2; j++) {
      const id = mod(n * 2 + j * 5, 8);
      const x = n * span + (j ? 209 : -12) - 53.2;
      if (x + 106.4 < left || x > right) continue;
      c.drawImage(atlas, id % 4 * 200, Math.floor(id / 4) * 200, 196, 196,
        x, roofs[id] - 38 + lift * .36, 106.4, 106.4);
    }
  }
}

function trail(c, time) {
  const strip = [];
  for (let i = 0; i <= 18; i++) strip.push(path(time - i * .026));
  for (const [size, color] of [[10, '#177fa466'], [6, '#49edee99'], [2, '#e1ffffcc']]) {
    c.fillStyle = color;
    c.beginPath();
    for (const side of [1, -1]) {
      for (let i = 0; i <= 18; i++) {
        const k = side > 0 ? i : 18 - i;
        const p = strip[k];
        c.lineTo(p.x, p.y + side * size * (1 - k / 18));
      }
    }
    c.fill();
  }
}

function rope(c, p, frame) {
  const q = p.u - Ts;
  if (q >= .42) return;
  const loose = Math.max(0, q / .42);
  const [dx, dy] = hand[q < 0 ? frame : Math.floor(Ts / dt)];
  const x = q < 0 ? p.x + dx : p.ax + (reach + dx) * (1 - loose) + 24 * Math.sin(Math.PI * loose);
  const y = q < 0 ? p.y + dy : dy - (rise + dy) * loose;
  const shot = Math.min(1, p.u / .085);
  const wave = q < 0 ? 7 * (1 - shot) : 15 * Math.sin(Math.PI * loose);
  c.globalAlpha = 1 - loose;
  c.beginPath();
  const knots = [];
  for (let i = 0; i <= 24; i++) {
    const f = i / 24;
    const bend = wave * Math.sin(f * Math.PI) * Math.sin(f * TAU * 2 - p.u * 30);
    const px = x + (p.ax - x) * f * shot + bend;
    const py = y - (rise + y) * f * shot + bend * .45;
    c.lineTo(px, py);
    if (i && i < 24 && i % 4 === 0) knots.push([px, py]);
  }
  c.lineWidth = 5.4;
  c.strokeStyle = '#080c22';
  c.stroke();
  c.lineWidth = 2.8;
  c.strokeStyle = '#eef0f5';
  c.stroke();
  c.fillStyle = '#fff';
  for (const [kx, ky] of knots) {
    c.beginPath();
    c.arc(kx, ky, 2.5, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  // Çapa kadrajın üstünde kaldığı için darbe elde okunmalı.
  const hit = (p.u - .085) / .16;
  if (hit >= 0 && hit < 1) {
    c.globalAlpha = 1 - hit;
    star(c, x + (p.ax - x) * .11, y - (rise + y) * .11, 10 + hit * 12, 9, .42);
    c.strokeStyle = '#101535';
    c.lineWidth = 1.2;
    c.stroke();
    c.globalAlpha = 1;
  }
  if (q >= 0 && q < .26) {
    c.globalAlpha = 1 - q / .26;
    c.beginPath();
    c.arc(p.ax + reach, 0, 26 + q * 96, 0, TAU);
    c.strokeStyle = '#ffca45';
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#fff5b4';
    c.lineWidth = 2;
    c.stroke();
    c.globalAlpha = 1;
  }
}

// Toplama, gövdenin merkezi geçmeden ilk temasta başlar.
const pickups = [.1, .29, .55, .69, .86, 1.07, 1.29, 1.5].map(time => {
  const { x, y } = path(time);
  let contact = time;
  while (path(contact).x > x - 19) contact -= .001;
  return { x, y, time, contact };
});

function coins(c, sheet, time, right) {
  for (let n = Math.floor((time - .22) / T); n * span < right + 20; n++) {
    for (const coin of pickups) {
      const age = time - n * T - coin.contact;
      const x = n * span + coin.x;
      if (age > .18 || x > right + 20) continue;
      const k = Math.max(0, age / .18);
      const r = 10 * (1 + k * 1.25);
      const spin = mod(Math.floor(time * 15 + coin.time * 7), 12);
      c.globalAlpha = 1 - k;
      c.drawImage(sheet, spin * 40, 0, 40, 40, x - r, coin.y - r, r * 2, r * 2);
      if (k) {
        c.fillStyle = '#ffeb80';
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5 + .4;
          const d = 12 + k * 25;
          star(c, x + Math.cos(a) * d, coin.y + Math.sin(a) * d, 5);
        }
      }
    }
  }
  c.globalAlpha = 1;
}

const scale = 1.06;
const start = 7 * dt;
const initialX = path(start).x;

function heroFrame(time, u) {
  // İp bırakılmadan uçuş pozuna geçme.
  const count = hand.length / 2;
  const last = u < Ts ? Math.floor(Ts / dt) : count - 1;
  return mod(Math.floor(time / T), 2) * count + Math.min(Math.round(u / dt), last);
}

const SCENE = {
  sources: Object.fromEntries(textures.map(key => [key, '/games/skyline/' + key + '.webp'])),
  still: 0,
  draw(c, { w, h, t, images }) {
    const time = start + t * .8;
    const p = path(time);
    const frame = heroFrame(time, p.u);
    const lead = 9 * Math.sin(TAU * (p.u / T - .17));
    const left = p.x - (w * .4 + lead) / scale;
    const right = left + w / scale;
    const lift = (L - rise - p.y) * .5;
    c.save();
    city(c, images, w, h, t, (p.x - initialX - lead) * scale, lift);
    c.translate(-left * scale, 0);
    c.scale(scale, 1);
    shops(c, images.shops, left, right, lift);
    c.translate(0, 42 + lift);
    c.scale(1, scale);
    c.lineJoin = c.lineCap = 'round';
    trail(c, time);
    coins(c, images.coins, time, right);
    rope(c, p, frame);
    const [cw, ch] = CELL;
    const sw = images.hero.width / COLS;
    const sh = images.hero.height * COLS / hand.length;
    c.drawImage(images.hero, frame % COLS * sw, Math.floor(frame / COLS) * sh, sw, sh,
      p.x - ORIGIN[0], p.y - ORIGIN[1], cw, ch);
    c.restore();
  },
};

export default function SkylineScene() {
  return (
    <div className="relative h-[190px] overflow-hidden rounded-card" style={{ backgroundColor: '#101b40' }}>
      <canvas aria-hidden="true" className="block h-full w-full" ref={useSceneCanvas(SCENE)} />
    </div>
  );
}
