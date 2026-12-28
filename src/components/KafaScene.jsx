import { useMemo } from 'react';
import { useLang } from '../lib/i18n';
import { useSceneCanvas } from '../lib/useSceneCanvas';

const TAU = Math.PI * 2;
const LOOP = 15;
const SHOT = 10.53;
const GOAL = 11;
const BALL_R = 12;
const PAD = 12;

const SOURCES = {
  day: '/games/kafa/day.webp',
  space: '/games/kafa/space.webp',
  p0: '/games/kafa/p0.webp',
  p1: '/games/kafa/p1.webp',
  boot0: '/games/kafa/boot0.webp',
  boot1: '/games/kafa/boot1.webp',
  ball: '/games/kafa/ball.webp',
};

const mod = (x, n) => x - n * Math.floor(x / n);
const clip = x => Math.min(1, Math.max(0, x));
const smooth = x => clip(x) ** 2 * (3 - 2 * clip(x));
const pulse = (t, center, span) => smooth(1 - Math.abs(t - center) / span);
const hash = i => {
  const a = Math.sin(i * 78.43 + 1.17) * 47381.3;
  return a - Math.floor(a);
};

// Konfeti parçaları deterministik: çizim anında rastgelelik yok.
const CONFETTI_COLORS = ['#ffe100', '#2b6de0', '#ffc93c', '#ffffff', '#ff5e6c'];
const BURST_BITS = Array.from({ length: 30 }, (_, i) => ({
  vx: -(30 + hash(i * 3 + 1) * 145),
  vy: -(85 + hash(i * 3 + 2) * 145),
  spin: (hash(i * 3 + 3) - 0.5) * 16,
  phase: hash(i * 7 + 5) * TAU,
  w: 3.4 + hash(i * 5 + 2) * 2.4,
  h: 1.8 + hash(i * 5 + 4) * 1.4,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  life: 1.55 + hash(i * 11 + 1) * 0.75,
}));
const RAIN_BITS = Array.from({ length: 36 }, (_, i) => ({
  u: hash(i * 13 + 7),
  delay: hash(i * 17 + 3) * 0.65,
  vy: 52 + hash(i * 19 + 2) * 58,
  sway: 8 + hash(i * 23 + 1) * 14,
  freq: 2.4 + hash(i * 29 + 4) * 2.8,
  spin: (hash(i * 31 + 5) - 0.5) * 14,
  phase: hash(i * 37 + 9) * TAU,
  w: 3.2 + hash(i * 41 + 2) * 2.2,
  h: 1.8 + hash(i * 43 + 3) * 1.3,
  color: CONFETTI_COLORS[(i + 2) % CONFETTI_COLORS.length],
}));

function pose(p, t, sx) {
  const idx = p.runs.findIndex(([end], j) => j && end >= t);
  const i = idx < 1 ? p.runs.length - 1 : idx;
  const [a, from] = p.runs[i - 1];
  const [b, to] = p.runs[i];
  const u = clip((t - a) / (b - a));
  const x = from + (to - from) * smooth(u);
  const speed = 6 * u * (1 - u) * (to - from) / (b - a);
  let lift = 0;
  let squash = 0;
  let tilt = Math.max(-0.22, Math.min(0.22, speed * 0.0014));
  let kick = 0;
  let hit = 0;
  for (const [peak, half, height] of p.jumps) {
    const v = (t - peak) / half;
    lift += height * Math.max(0, 1 - v * v);
    squash += 0.13 * pulse(t, peak - half - 0.06, 0.11)
      + 0.16 * pulse(t, peak + half + 0.04, 0.12)
      - 0.085 * pulse(Math.abs(v), 0.8, 0.24);
  }
  for (const at of p.headers) {
    hit += pulse(t, at + 0.02, 0.12);
    tilt += (0.21 * pulse(t, at + 0.055, 0.16) - 0.16 * pulse(t, at - 0.13, 0.14)) * p.facing;
  }
  for (const at of p.kicks) kick += pulse(t, at + 0.04, t < at + 0.04 ? 0.19 : 0.28);
  const runScale = 65 + 25 * (sx - 1);
  const run = clip(Math.abs(speed) / runScale) * (1 - clip(lift / 6));
  const cadence = 4 + 1.4 * clip((sx - 1) / 1.8);
  const step = Math.sin(t * TAU * cadence);
  squash += 0.1 * hit + 0.024 * Math.cos(t * TAU * 2);
  const y = 133 - lift + 23 * squash - 2 * run * Math.abs(step);
  return { x, y, run, step, tilt, kick, squash, lift };
}

// Genişliğe göre kale ve yatay koreografi bir kez hesaplanır; temas mesafeleri sabit kalır.
const planCache = new Map();
function planFor(w) {
  const key = Math.round(w);
  let plan = planCache.get(key);
  if (plan) return plan;

  // Oyundaki gibi direk içte, üst direk ve ağ kartın kenarından dışarı akar:
  // arkada boşluk kalırsa kale ters duruyormuş gibi okunuyor.
  const postX = w / 2 - 34;
  const sx = postX / 94;
  const lim = postX - 22;
  const inField = x => Math.max(-lim, Math.min(lim, x));
  const kickoffX = -69 * (1 + (sx - 1) * 0.65);

  const beats = [
    [0, 0, 62, 0], [0.64, 0, 152, 22.5],
    [1.86, 42 * sx, 69, 74], [2.97, -48 * sx, 71, 52], [3.93, 24 * sx, 93, 40],
    [4.56, -(postX - 20), 122, 14], [5.85, 9 * sx, 152, 91], [6.21, 32 * sx, 133, 7],
    [7.38, -30 * sx, 67, 69], [8.52, 46 * sx, 78, 53],
    [9.84, -14 * sx, 152, 73], [SHOT, -34 * sx, 124, 26],
    [GOAL, postX + 22, 130, 8], [11.33, postX + 14, 152, 6],
    [11.72, postX + 17, 152, 9], [11.94, postX + 18, 152, 3], [12.08, postX + 18, 152, 1],
  ];

  let rot = 0;
  const flights = beats.slice(1).map(([end, x, y, rise], i) => {
    const [start, x0, y0] = beats[i];
    const dt = end - start;
    const dx = x - x0;
    const dy = y - y0;
    const vx = dx / dt;
    const vy0 = (dy - 4 * rise) / dt;
    const vy1 = (dy + 4 * rise) / dt;
    const omega = i === 0 ? 0.6 : i === 11 ? 28 : vx / BALL_R + Math.sign(vx) * 2.4;
    const rot0 = rot;
    rot += omega * dt;
    return { start, end, dt, x0, y0, dx, dy, rise, vx, vy0, vy1, rot0, omega };
  });

  const impacts = flights.slice(1).map((next, i) => {
    const prev = flights[i];
    const dvx = next.vx - prev.vx;
    const dvy = next.vy0 - prev.vy1;
    const dv = Math.hypot(dvx, dvy);
    return {
      t: next.start,
      x: next.x0,
      y: next.y0,
      ang: Math.atan2(dvy, dvx),
      strength: clip(dv / (520 * (0.65 + 0.35 * sx))) * 0.28 + 0.06,
    };
  });

  // Kale çizgisi kurtarışı dışında oyuncular daima kale direğinin önünde kalır.
  const players = [
    {
      facing: 1,
      runs: [
        [0, kickoffX], [0.67, -39], [1.2, inField(-56 * sx)], [2, inField(-66 * sx)],
        [3.02, inField(-48 * sx - 24)], [3.74, inField(-56 * sx)],
        [4.54, -(postX + 9)], [4.62, -(postX + 9)], [5.05, -(postX - 24)],
        [5.8, inField(-60 * sx)], [6.4, inField(-66 * sx)], [7.42, inField(-30 * sx - 23)],
        [8.4, inField(-42 * sx)], [9.32, inField(-64 * sx)], [10, inField(-70 * sx)],
        [10.55, inField(-34 * sx - 36)], [10.85, inField(-34 * sx - 28)],
        [11.2, inField(-58 * sx)], [12.48, inField(-26 * sx)], [13, inField(-32 * sx)],
        [14.2, kickoffX], [LOOP, kickoffX],
      ],
      jumps: [[2.97, 0.39, 42], [7.38, 0.42, 46], [SHOT, 0.28, 26], [11.64, 0.36, 44], [12.35, 0.3, 29]],
      headers: [2.97, 4.56, 7.38],
      kicks: [0.64, SHOT],
      blinks: [1.4, 3.6, 6.15, 8.83, 12.8, 14.45],
    },
    {
      facing: -1,
      runs: [
        [0, -kickoffX], [0.8, inField(70 * sx)], [1.9, inField(42 * sx + 24)], [2.61, inField(70 * sx)],
        [3.96, inField(24 * sx + 26)], [4.46, inField(38 * sx)], [5.18, inField(68 * sx)],
        [6.24, inField(32 * sx + 38)], [7, inField(55 * sx)], [7.85, inField(70 * sx)],
        [8.56, inField(46 * sx + 24)], [9.48, inField(47 * sx)], [10.14, inField(58 * sx)],
        [10.9, inField(66 * sx)], [11.52, inField(70 * sx)], [12.9, inField(64 * sx)],
        [13.3, inField(68 * sx)], [14.2, -kickoffX], [LOOP, -kickoffX],
      ],
      jumps: [[1.86, 0.39, 44], [3.93, 0.29, 22], [6.21, 0.24, 17], [8.52, 0.38, 35], [10.84, 0.46, 72]],
      headers: [1.86, 3.93, 8.52],
      kicks: [6.21],
      blinks: [0.41, 2.54, 5.2, 7.12, 9.75, 11.52, 13.55],
    },
  ];

  const hitFx = [
    [1, '#ffffff', 18], [2, '#ffffff', 19], [3, '#ffffff', 19], [4, '#ffffff', 17],
    [5, '#7fd1ff', 26], [7, '#ffffff', 21], [8, '#ffffff', 20], [9, '#ffffff', 19],
  ].map(([bi, color, r]) => ({ t: beats[bi][0], x: beats[bi][1], y: beats[bi][2], color, r }));

  const dustPuffs = [
    [1, 4], [6, 6], [10, 5], [13, 4], [14, 3],
  ].map(([bi, n]) => ({ t: beats[bi][0], x: beats[bi][1], n }));
  for (const p of players) {
    for (const [peak, half] of p.jumps) {
      const tJump = peak - half;
      const tLand = peak + half;
      dustPuffs.push({ t: tJump, x: pose(p, tJump, sx).x, n: 3 });
      dustPuffs.push({ t: tLand, x: pose(p, tLand, sx).x, n: 4 });
    }
  }

  plan = {
    postX,
    sx,
    shotX: beats[11][1],
    flights,
    impacts,
    players,
    hitFx,
    dustPuffs,
  };
  if (planCache.size > 16) planCache.clear();
  planCache.set(key, plan);
  return plan;
}

function ballAt(plan, t) {
  const f = plan.flights.find(a => a.end >= t) ?? plan.flights.at(-1);
  const u = clip((t - f.start) / f.dt);
  const done = t > f.end;
  return {
    x: f.x0 + f.dx * u,
    y: f.y0 + f.dy * u - 4 * f.rise * u * (1 - u),
    vx: done ? 0 : f.vx,
    vy: done ? 0 : (f.dy - 4 * f.rise * (1 - 2 * u)) / f.dt,
    rot: f.rot0 + f.omega * Math.min(t - f.start, f.dt),
  };
}

function chargeAt(u) {
  if (u < SHOT) {
    return clip(
      0.12 + 0.30 * clip(u / 8.95)
      + 0.10 * smooth((u - 0.62) / 0.25)
      + 0.14 * smooth((u - 2.95) / 0.25)
      + 0.19 * smooth((u - 4.54) / 0.28)
      + 0.15 * smooth((u - 7.36) / 0.30),
    );
  }
  if (u < 11.15) return 1 - smooth((u - SHOT) / (11.15 - SHOT));
  if (u < 13.8) return 0;
  return 0.12 * smooth((u - 13.8) / 1.15);
}

function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

function sparkle(c, x, y, r, color = '#fffce1') {
  c.fillStyle = color;
  c.beginPath();
  for (let j = 0; j < 8; j++) {
    const a = j * TAU / 8;
    const d = j % 2 ? r * 0.24 : r;
    c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  c.closePath();
  c.fill();
}

function shadow(c, x, r, lift, alpha = 1) {
  const k = 1 - clip(lift / 155) * 0.65;
  c.save();
  c.globalAlpha *= k * alpha;
  oval(c, x, 164, r * k, 4 * k, '#04122738');
  oval(c, x, 164, r * k * 0.72, 2.6 * k, '#02141e58');
  c.restore();
}

// Ağın uçları direklerde ve zeminde sabit kalır; gol yüksekliğinde dışa esner.
function netPush(x, y, amp) {
  if (!amp) return 0;
  const peak = 0.45 + 0.55 * Math.exp(-(((y - 46) / 22) ** 2));
  return amp * ((x / 36) ** 1.3) * Math.sin(Math.PI * y / 80) * peak;
}

function goalBack(c, f, postX, amp) {
  c.save();
  c.scale(f, 1);
  c.translate(postX, 84);
  c.beginPath();
  c.moveTo(0, 0);
  for (let y = 0; y <= 80; y += 5) c.lineTo(36 + netPush(36, y, amp), y);
  c.lineTo(0, 80);
  c.closePath();
  c.fillStyle = 'rgba(8, 18, 38, 0.42)';
  c.fill();
  c.fillStyle = 'rgba(0, 0, 0, 0.22)';
  c.fillRect(0, 76, 36, 4);
  c.restore();
}

function drawGoalFront(c, amp) {
  const N = 7;
  c.strokeStyle = 'rgba(240, 248, 255, 0.54)';
  c.lineWidth = 0.85;
  c.beginPath();
  for (let k = -78; k <= 114; k += 6) {
    // Sol üstten sağ alta çapraz teller
    const x1a = Math.max(0, k);
    const x2a = Math.min(36, 80 + k);
    if (x2a > x1a) {
      for (let i = 0; i <= N; i++) {
        const x = x1a + (x2a - x1a) * i / N;
        const y = x - k;
        const px = x + netPush(x, y, amp);
        if (i === 0) c.moveTo(px, y);
        else c.lineTo(px, y);
      }
    }
    // Sağ üstten sol alta çapraz teller
    const x1b = Math.max(0, k - 80);
    const x2b = Math.min(36, k);
    if (x2b > x1b) {
      for (let i = 0; i <= N; i++) {
        const x = x1b + (x2b - x1b) * i / N;
        const y = k - x;
        const px = x + netPush(x, y, amp);
        if (i === 0) c.moveTo(px, y);
        else c.lineTo(px, y);
      }
    }
  }
  // Arka kenar ipi
  for (let y = 0; y <= 80; y += 5) {
    const px = 36 + netPush(36, y, amp);
    if (y === 0) c.moveTo(px, y);
    else c.lineTo(px, y);
  }
  c.stroke();

  oval(c, 0, 80, 7, 2.2, '#02122466');
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 79);
  c.lineTo(0, 0);
  c.lineTo(36, 0);
  for (const [width, color] of [[6.2, '#08152bc2'], [4.6, '#c1ccd9'], [2.8, '#ffffff']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  oval(c, 0, 0, 2.2, 2.2, '#ffc93c');
  oval(c, -0.6, -0.6, 0.9, 0.9, '#fff5af');
}

let cachedGoalFront = null;
function staticGoalCanvas() {
  if (cachedGoalFront) return cachedGoalFront;
  const cv = document.createElement('canvas');
  cv.width = 104;
  cv.height = 184;
  const c = cv.getContext('2d');
  c.scale(2, 2);
  c.translate(8, 6);
  drawGoalFront(c, 0);
  cachedGoalFront = cv;
  return cv;
}

function goalFront(c, f, postX, amp) {
  c.save();
  c.scale(f, 1);
  c.translate(postX, 84);
  if (Math.abs(amp) > 0.15) drawGoalFront(c, amp);
  else c.drawImage(staticGoalCanvas(), -8, -6, 52, 92);
  c.restore();
}

const stadiumCache = new WeakMap();
function stadiumLayer(img, w) {
  let cached = stadiumCache.get(img);
  if (cached?.w === w) return cached.cv;
  const cv = document.createElement('canvas');
  cv.width = (w + PAD * 2) * 2;
  cv.height = (190 + PAD * 2) * 2;
  const c = cv.getContext('2d');
  c.scale(2, 2);
  c.translate(w / 2 + PAD, PAD);
  const width = Math.max(w + PAD * 2, 420);
  // Ufuk çizgisi her genişlikte y = 77 civarında sabitlenir.
  c.drawImage(img, -width / 2, 77 - width * 0.224, width, width * 9 / 16);
  const shade = c.createLinearGradient(0, -PAD, 0, 190 + PAD);
  shade.addColorStop(0, '#06133828');
  shade.addColorStop(0.42, '#0413372e');
  shade.addColorStop(0.7, '#0716380a');
  shade.addColorStop(1, '#020c28cf');
  c.fillStyle = shade;
  c.fillRect(-w / 2 - PAD, -PAD, w + PAD * 2, 190 + PAD * 2);
  cached = { w, cv };
  stadiumCache.set(img, cached);
  return cv;
}

function backdrop(c, img, w, u) {
  const layer = stadiumLayer(img, w);
  c.drawImage(layer, -w / 2 - PAD, -PAD, w + PAD * 2, 190 + PAD * 2);

  const age = u - GOAL;
  const cheer = smooth(age * 6) * smooth((2.7 - age) * 2);
  const width = Math.max(w + PAD * 2, 420);
  // Çatı ve gökyüzünde basamak oluşmaması için yalnızca ön seyirci bandı içten esner.
  const crowdTop = Math.max(0, 77 - width * 0.079);
  const crowdBot = 77 - width * 0.025;
  const crowdH = crowdBot - crowdTop;

  if (crowdH > 6) {
    const halfH = crowdH * 0.5;
    const midY = crowdTop + halfH;
    const syTop = (crowdTop + PAD) * 2;
    const syMid = (midY + PAD) * 2;
    const shHalf = halfH * 2;
    for (let x = -w / 2; x < w / 2; x += 8) {
      const seg = Math.min(8, w / 2 - x);
      const dy = (0.55 + cheer * 2.6) * (0.5 + 0.5 * Math.sin(TAU * u * 3 + x * 0.024));
      const sx = (x + w / 2 + PAD) * 2;
      const sw = seg * 2;
      c.drawImage(layer, sx, syTop, sw, shHalf, x, crowdTop, seg, halfH - dy);
      c.drawImage(layer, sx, syMid, sw, shHalf, x, midY - dy, seg, halfH + dy);
    }
  }

  const flagBase = crowdBot - 4 - 2.4 * cheer;
  for (let i = -4; i <= 4; i++) {
    if (!i || Math.abs(i * 68) > w / 2 + 10) continue;
    c.save();
    c.translate(i * 68, flagBase);
    c.rotate(0.17 * Math.sin(u * TAU + i) * (1 + cheer * 0.6));
    c.fillStyle = '#fff6ce';
    c.fillRect(0, -19, 1, 19);
    for (let j = 0; j < 14; j++) {
      c.fillStyle = i < 0 ? '#ffcf1e' : '#229aff';
      const fy = -19 + 1.6 * Math.sin(j * 0.39 - TAU * u * 2 + i);
      c.fillRect(j, fy, 1.2, 9);
      c.fillStyle = '#122958';
      c.fillRect(j, fy + 3, 1.2, 3);
    }
    c.restore();
  }

  for (let i = 0; i < 18; i++) {
    const k = pulse((u + hash(i) * 3) % 3, 1, 0.12 + cheer * 0.15);
    if (k > 0.01) {
      const sy = crowdTop + 3 + hash(i + 36) * Math.max(6, crowdH - 6);
      sparkle(c, (hash(i + 25) - 0.5) * w, sy, k * (3.8 + 2.8 * cheer));
    }
  }
}

function drawPlayer(c, images, plan, u, i, s) {
  const p = plan.players[i];
  const f = p.facing;
  const { x, y, step, run, tilt, kick, squash, lift } = s;
  const sad = i ? smooth((u - 11.31) * 3) * smooth((13.75 - u) * 2) : 0;

  c.save();
  c.translate(x, y + sad * 3);
  c.rotate(tilt - f * kick * 0.16 + f * sad * 0.27);
  c.scale(1 + squash * 0.52, 1 - squash - 0.09 * sad);
  c.drawImage(images['p' + i], -34, -34, 68, 68);
  if (p.blinks.some(at => Math.abs(u - at) < 0.054)) {
    c.scale(f, 1);
    for (const [cx, cy, r] of [[1, 1.6, 5.7], [15, 1, 2.65]]) {
      oval(c, cx, cy, r, 4.1, i ? '#ffe2be' : '#ef9651');
      c.beginPath();
      c.moveTo(cx - r, cy);
      c.quadraticCurveTo(cx, cy + 2.6, cx + r, cy);
      c.strokeStyle = '#311422';
      c.lineWidth = 1.4;
      c.stroke();
    }
  }
  c.restore();

  // Gol yiyen rakibin şakağında kısa ter damlası (matchanim'deki gibi).
  if (sad > 0.05) {
    const dropAge = clip((u - 11.35) / 1.9);
    const dx = x + 18;
    const dy = y - 10 + dropAge * 9;
    c.save();
    c.globalAlpha = sad;
    c.translate(dx, dy);
    c.scale(0.85, 0.85);
    c.beginPath();
    c.moveTo(0, -5);
    c.bezierCurveTo(3.5, 0, 4.2, 2.5, 4.2, 4.2);
    c.arc(0, 4.2, 4.2, 0, Math.PI);
    c.bezierCurveTo(-4.2, 2.5, -3.5, 0, 0, -5);
    c.closePath();
    c.fillStyle = '#7fd0ff';
    c.fill();
    c.lineWidth = 1.1;
    c.strokeStyle = '#1b4a78';
    c.stroke();
    oval(c, -1.2, 3.6, 1, 1.8, '#ffffffcc');
    c.restore();
  }

  // Gol sevincinde oyuncunun başında altın parıltılar.
  if (!i && u > 11.2 && u < 12.9) {
    const joyA = smooth((u - 11.2) / 0.25) * smooth((12.9 - u) / 0.35);
    c.save();
    c.globalAlpha = joyA;
    for (let k = 0; k < 4; k++) {
      const ph = mod(u * 2.2 + k * 0.27, 1);
      const a = k * 1.57 + 0.4;
      const r = (1 - ph) * 4.5 * smooth(ph * 5);
      if (r > 0.2) {
        sparkle(c, x + Math.cos(a) * (16 + ph * 12), y - 22 - ph * 14, r, k % 2 ? '#ffe169' : '#ffffff');
      }
    }
    c.restore();
  }

  const stride = 4 + 1.5 * clip((plan.sx - 1) / 1.8);
  c.save();
  c.translate(x + f * (4 + 13 * kick + step * run * stride), 154 - lift - 3 * run * Math.abs(step) - kick * 4);
  c.scale(f, 1);
  c.rotate(0.32 * run * step - 0.25 * clip(lift / 10) - 0.92 * kick);
  const r = 19 + kick * 1.6;
  c.drawImage(images['boot' + i], -r, -r, 2 * r, 2 * r);
  c.restore();
}

function drawDust(c, plan, u) {
  c.fillStyle = '#e7f0e2';
  for (let i = 0; i < plan.dustPuffs.length; i++) {
    const puff = plan.dustPuffs[i];
    const age = u - puff.t;
    if (age < 0 || age > 0.32) continue;
    const f = age / 0.32;
    for (let j = 0; j < puff.n; j++) {
      const seed = i * 19 + j * 7;
      const spread = (hash(seed) - 0.5) * 28;
      const rise = 6 + hash(seed + 1) * 10;
      c.globalAlpha = 0.45 * (1 - f);
      c.beginPath();
      c.arc(puff.x + spread * f, 163 - rise * f, 2.2 + f * 3.6, 0, TAU);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

function drawSuperTrail(c, plan, u) {
  if (u < SHOT || u > GOAL + 0.32) return;
  const headT = Math.min(u, GOAL);
  const fade = u > GOAL ? 1 - smooth((u - GOAL) / 0.32) : 1;
  const span = Math.min(0.36, headT - SHOT);

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = fade;

  if (span > 0.005) {
    const steps = 16;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(ballAt(plan, headT - (i / steps) * span));
    }

    // Üç katmanlı alev kuyruğu: dış kor, orta altın, iç beyaz çekirdek.
    for (const [radius, color, wob] of [
      [15.5, 'rgba(255, 76, 18, 0.56)', 2.4],
      [10.2, 'rgba(255, 196, 38, 0.80)', 1.5],
      [4.8, 'rgba(255, 250, 224, 0.94)', 0.6],
    ]) {
      c.fillStyle = color;
      c.beginPath();
      for (const side of [1, -1]) {
        for (let i = 0; i <= steps; i++) {
          const k = side > 0 ? i : steps - i;
          const p = pts[k];
          const frac = 1 - k / steps;
          const flutter = wob * Math.sin(k * 1.35 - u * 44) * (1 - frac);
          c.lineTo(p.x, p.y + side * radius * (frac ** 0.85) + flutter);
        }
      }
      c.closePath();
      c.fill();
    }

    // Hız çizgileri (matchfx.js fxstreak dili).
    c.lineCap = 'round';
    c.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const oy = (i - 2) * 5.2 + Math.sin(u * 28 + i) * 1.2;
      const p0 = pts[1 + i * 2];
      const p1 = pts[Math.min(steps, 6 + i * 2)];
      c.globalAlpha = fade * (0.45 - i * 0.06);
      c.strokeStyle = '#e8f4ff';
      c.beginPath();
      c.moveTo(p0.x, p0.y + oy);
      c.lineTo(p1.x, p1.y + oy);
      c.stroke();
    }
  }

  // Kopan kor kıvılcımları.
  for (let i = 0; i < 14; i++) {
    const lag = 0.03 + hash(i * 11 + 2) * 0.34;
    const st = headT - lag;
    if (st < SHOT) continue;
    const p = ballAt(plan, st);
    const k = lag / 0.37;
    const oy = (hash(i * 13 + 5) - 0.5) * 18 - k * 9;
    const r = (1 - k) * (1.8 + hash(i * 7 + 1) * 2.1);
    c.fillStyle = i % 3 === 0 ? '#fff6cf' : i % 3 === 1 ? '#ffd24a' : '#ff6b1a';
    c.globalAlpha = fade * (1 - k) * 0.95;
    c.beginPath();
    c.arc(p.x - k * 10, p.y + oy, r, 0, TAU);
    c.fill();
  }

  // Süper şut çıkış patlaması: çift halka ve kıvılcım serpintisi.
  const launch = u - SHOT;
  if (launch < 0.42) {
    const lf = launch / 0.42;
    const sx = plan.shotX;
    const sy = 124;
    c.globalAlpha = (1 - lf) * 0.85;
    c.strokeStyle = '#ffd24a';
    c.lineWidth = 3 * (1 - lf);
    c.beginPath();
    c.arc(sx, sy, 10 + lf * 36, 0, TAU);
    c.stroke();
    if (launch > 0.05) {
      const lf2 = (launch - 0.05) / 0.37;
      c.globalAlpha = (1 - lf2) * 0.65;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2 * (1 - lf2);
      c.beginPath();
      c.arc(sx, sy, 6 + lf2 * 24, 0, TAU);
      c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + hash(i * 5) * 0.35;
      const dist = (14 + hash(i * 9) * 32) * smooth(lf * 1.4);
      c.globalAlpha = (1 - lf) * 0.95;
      c.fillStyle = i % 2 ? '#ffe484' : '#ff8a2a';
      c.beginPath();
      c.arc(sx + Math.cos(a) * dist, sy + Math.sin(a) * dist, 2.2 * (1 - lf), 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

function drawHitRings(c, plan, u) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const h of plan.hitFx) {
    const age = u - h.t;
    if (age < 0 || age > 0.25) continue;
    const f = age / 0.25;
    c.globalAlpha = (1 - f) * 0.72;
    c.strokeStyle = h.color;
    c.lineWidth = 2.4 * (1 - f * 0.7);
    c.beginPath();
    c.arc(h.x, h.y, 6 + f * h.r, 0, TAU);
    c.stroke();
  }
  // Santra topu belirirken ince altın halka.
  if (u > 14.6) {
    const f = clip((u - 14.6) / 0.36);
    c.globalAlpha = (1 - f) * 0.5;
    c.strokeStyle = '#ffd24a';
    c.lineWidth = 1.8 * (1 - f);
    c.beginPath();
    c.arc(0, 62, 8 + f * 18, 0, TAU);
    c.stroke();
  }
  c.restore();
}

function drawBall(c, images, plan, u) {
  let b;
  let alpha = 1;
  let popScale = 1;
  if (u >= 14.6) {
    const k = smooth((u - 14.6) / 0.35);
    b = { x: 0, y: 62, vx: 0, vy: 0, rot: 0 };
    alpha = k;
    popScale = 0.55 + 0.45 * k;
  } else if (u > 13.85) {
    return;
  } else {
    b = ballAt(plan, u);
    if (u > 13.4) alpha = 1 - smooth((u - 13.4) / 0.45);
  }

  shadow(c, b.x, 12.5, 152 - b.y, alpha);

  // Süper şut esnasında topun çevresinde sıcak altın hale.
  if (u >= SHOT && u < GOAL + 0.28) {
    const glowA = u > GOAL ? 1 - smooth((u - GOAL) / 0.28) : 1;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.85 * glowA;
    const g = c.createRadialGradient(b.x, b.y, 4, b.x, b.y, 26);
    g.addColorStop(0, 'rgba(255, 246, 196, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 178, 36, 0.55)');
    g.addColorStop(1, 'rgba(255, 92, 16, 0)');
    c.fillStyle = g;
    c.fillRect(b.x - 26, b.y - 26, 52, 52);
    c.restore();
  }

  // Çarpma ezilmesi ve yüksek hızda uzama (matchanim.js eksen mantığı).
  let sq = 0;
  let sqAng = 0;
  for (const imp of plan.impacts) {
    const age = u - imp.t;
    if (age >= 0 && age < 0.22) {
      sq = imp.strength * Math.exp(-age * 16) * Math.cos(age * 32);
      sqAng = imp.ang;
      break;
    }
  }
  const speed = Math.hypot(b.vx, b.vy);
  const stretchStart = 170 * (0.7 + 0.3 * plan.sx);
  const stretch = speed > stretchStart ? Math.min(0.24, (speed - stretchStart) * 0.001) : 0;
  let ang = 0;
  let along = 1;
  let perp = 1;
  if (Math.abs(sq) > 0.015) {
    ang = sqAng;
    along = 1 - sq;
    perp = 1 + sq * 0.55;
  } else if (stretch > 0.01) {
    ang = Math.atan2(b.vy, b.vx);
    along = 1 + stretch;
    perp = 1 - stretch * 0.45;
  }

  c.save();
  c.globalAlpha = alpha;
  c.translate(b.x, b.y);
  c.rotate(ang);
  c.scale(along * popScale, perp * popScale);
  c.rotate(b.rot - ang);
  c.drawImage(images.ball, -BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);
  c.restore();
}

function drawConfetti(c, w, postX, u) {
  const age = u - GOAL;
  if (age < 0 || age > 2.75) return;

  c.save();
  // Kale ağzından patlayan konfeti.
  for (const b of BURST_BITS) {
    if (age > b.life) continue;
    const drag = (1 - Math.exp(-age * 1.45)) / 1.45;
    const x = postX + 2 + b.vx * drag;
    const y = 96 + b.vy * drag + 125 * age * age;
    if (y > 195) continue;
    c.save();
    c.globalAlpha = clip((b.life - age) / 0.45);
    c.translate(x, y);
    c.rotate(b.phase + age * b.spin);
    c.scale(1, Math.cos(age * 10 + b.phase));
    c.fillStyle = b.color;
    c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    c.restore();
  }

  // Tribün üstünden süzülen konfeti yağmuru.
  for (const r of RAIN_BITS) {
    const a = age - r.delay;
    if (a < 0 || a > 2.1) continue;
    const x = (r.u - 0.5) * (w - 16) + Math.sin(a * r.freq + r.phase) * r.sway;
    const y = -8 + a * r.vy;
    if (y > 195) continue;
    c.save();
    c.globalAlpha = clip(a * 5) * clip((2.1 - a) / 0.55);
    c.translate(x, y);
    c.rotate(r.phase + a * r.spin);
    c.scale(1, Math.cos(a * 8 + r.phase));
    c.fillStyle = r.color;
    c.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
    c.restore();
  }
  c.restore();
}

function drawChargeBar(c, w, u, label) {
  const charge = chargeAt(u);
  const ready = u >= 8.9 && u < 10.95 ? smooth((u - 8.9) / 0.2) * smooth((10.95 - u) / 0.16) : 0;
  const barW = Math.min(156, w * 0.56);
  const barH = 6.5;
  const x0 = -barW / 2;
  const y0 = 176.5;

  c.save();
  // Hazırken barın çevresinde yumuşak altın parıltı (shadowBlur yerine degrade).
  if (ready > 0.02) {
    const pulseA = 0.28 + 0.18 * Math.sin(u * 14);
    const glow = c.createLinearGradient(0, y0 - 4, 0, y0 + barH + 4);
    glow.addColorStop(0, 'rgba(255, 210, 74, 0)');
    glow.addColorStop(0.5, `rgba(255, 210, 74, ${(pulseA * ready).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 210, 74, 0)');
    c.fillStyle = glow;
    c.fillRect(x0 - 8, y0 - 4, barW + 16, barH + 8);
  }

  c.beginPath();
  c.roundRect(x0, y0, barW, barH, barH / 2);
  c.fillStyle = 'rgba(7, 17, 38, 0.78)';
  c.fill();

  const fillW = (barW - 2) * charge;
  if (fillW > 1) {
    c.save();
    c.beginPath();
    c.roundRect(x0 + 1, y0 + 1, fillW, barH - 2, (barH - 2) / 2);
    c.clip();
    const g = c.createLinearGradient(0, y0, 0, y0 + barH);
    if (ready > 0.3) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#fff3a8');
      g.addColorStop(0.7, '#ffcf3a');
      g.addColorStop(1, '#ff9a1a');
    } else {
      g.addColorStop(0, '#fff1b0');
      g.addColorStop(0.35, '#ffd24a');
      g.addColorStop(0.7, '#f0a417');
      g.addColorStop(1, '#c97a08');
    }
    c.fillStyle = g;
    c.fillRect(x0 + 1, y0 + 1, fillW, barH - 2);

    // Dolgu üstünden kayan parlama şeridi.
    const period = ready > 0.3 ? 0.9 : 2.1;
    const phase = mod(u, period) / period;
    const gx = x0 - 20 + phase * (fillW + 44);
    const glint = c.createLinearGradient(gx, 0, gx + 28, 0);
    glint.addColorStop(0, 'rgba(255,255,255,0)');
    glint.addColorStop(0.5, ready > 0.3 ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.45)');
    glint.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glint;
    c.beginPath();
    c.moveTo(gx + 6, y0);
    c.lineTo(gx + 28, y0);
    c.lineTo(gx + 22, y0 + barH);
    c.lineTo(gx, y0 + barH);
    c.closePath();
    c.fill();
    c.restore();
  }

  c.beginPath();
  c.roundRect(x0, y0, barW, barH, barH / 2);
  c.lineWidth = 1;
  c.strokeStyle = ready > 0.3 ? 'rgba(255, 241, 168, 0.92)' : 'rgba(255, 210, 74, 0.38)';
  c.stroke();

  if (ready > 0.02) {
    c.save();
    c.globalAlpha = ready;
    for (let i = 0; i < 4; i++) {
      const sp = pulse(mod(u * 2.4 + i * 0.29, 1), 0.5, 0.28);
      if (sp > 0.05) {
        sparkle(c, x0 + (0.14 + 0.72 * hash(i * 17 + 3)) * barW, y0 - 1, sp * 3.2);
      }
    }
    const pop = 1 + 0.035 * Math.sin(u * 14);
    c.translate(0, y0 - 2.5);
    c.scale(pop, pop);
    c.font = '800 7.5px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'bottom';
    c.lineJoin = 'round';
    c.lineWidth = 2.6;
    c.strokeStyle = '#071126';
    c.strokeText(label, 0, 0);
    c.fillStyle = '#ffe066';
    c.fillText(label, 0, 0);
    c.restore();
  }
  c.restore();
}

function render(c, { w, h, t, images }, label) {
  if (w <= 0 || h <= 0) return;
  const plan = planFor(w);
  const { postX, sx } = plan;
  const u = mod(t, LOOP);
  const loopIdx = mod(Math.floor(t / LOOP), 2);
  const curBg = loopIdx ? images.space : images.day;
  const nextBg = loopIdx ? images.day : images.space;

  // Gol anında kısa kamera vuruşu ve sönümlü sarsıntı.
  const goalAge = u - GOAL;
  const inPunch = goalAge >= 0 && goalAge < 0.55;
  const zoom = inPunch ? 1 + 0.042 * smooth(goalAge / 0.04) * Math.exp(-goalAge * 6.5) : 1;
  const shakeX = inPunch ? 2.8 * Math.sin(goalAge * 68) * Math.exp(-goalAge * 10) : 0;
  const shakeY = inPunch ? 1.8 * Math.cos(goalAge * 83) * Math.exp(-goalAge * 10) : 0;
  const netAge = u - (GOAL - 0.05);
  const netAmp = netAge > 0 && netAge < 1.05 ? 12.5 * Math.sin(netAge * 24) * Math.exp(-netAge * 5) : 0;

  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.translate(w / 2 + shakeX, (h - 190) / 2 + shakeY);
  if (zoom !== 1) {
    const px = postX * 0.24;
    c.translate(px, 115);
    c.scale(zoom, zoom);
    c.translate(-px, -115);
  }

  // Her tur sonunda gündüz ve uzay stadyumları arasında çapraz ışık geçişi.
  const wipe = u > 14.25 ? smooth((u - 14.25) / 0.7) : 0;
  if (wipe < 1) backdrop(c, curBg, w, u);
  if (wipe > 0) {
    const wx = (-w / 2 - 48) + (w + 96) * wipe;
    c.save();
    c.beginPath();
    c.moveTo(-w / 2 - PAD, -PAD);
    c.lineTo(wx + 14, -PAD);
    c.lineTo(wx - 14, 190 + PAD);
    c.lineTo(-w / 2 - PAD, 190 + PAD);
    c.closePath();
    c.clip();
    backdrop(c, nextBg, w, u);
    c.restore();

    if (wipe > 0.01 && wipe < 0.99) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      c.moveTo(wx + 14, -PAD);
      c.lineTo(wx - 14, 190 + PAD);
      c.lineWidth = 10;
      c.strokeStyle = 'rgba(255, 210, 74, 0.28)';
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(255, 248, 214, 0.85)';
      c.stroke();
      c.restore();
    }
  }

  // Kale iç gölgeleri oyuncu ve topun arkasında kalır.
  goalBack(c, -1, postX, 0);
  goalBack(c, 1, postX, netAmp);

  const poses = plan.players.map(p => pose(p, u, sx));
  shadow(c, poses[0].x, 22, poses[0].lift);
  shadow(c, poses[1].x, 22, poses[1].lift);
  drawDust(c, plan, u);
  drawPlayer(c, images, plan, u, 0, poses[0]);
  drawPlayer(c, images, plan, u, 1, poses[1]);
  drawSuperTrail(c, plan, u);
  drawBall(c, images, plan, u);
  drawHitRings(c, plan, u);

  // Ağ ve direkler topun önünde çizilir: golde top gerçekten ağın içine girer.
  goalFront(c, -1, postX, 0);
  goalFront(c, 1, postX, netAmp);

  // Gol anında sağ kenarda takım rengi parlama.
  if (goalAge >= 0 && goalAge < 0.5) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.24 * (1 - goalAge / 0.5);
    const sweep = c.createLinearGradient(w / 2, 0, w / 2 - 90, 0);
    sweep.addColorStop(0, '#ffe100');
    sweep.addColorStop(1, 'rgba(255, 225, 0, 0)');
    c.fillStyle = sweep;
    c.fillRect(w / 2 - 90, -PAD, 90 + PAD, 190 + PAD * 2);
    c.restore();
  }

  drawConfetti(c, w, postX, u);
  c.restore();

  // Süper şut barı kamera sarsıntısından etkilenmeden sabit durur.
  c.save();
  c.translate(w / 2, (h - 190) / 2);
  drawChargeBar(c, w, u, label);
  c.restore();
}

const sceneCache = new Map();
function getScene(label) {
  let scene = sceneCache.get(label);
  if (!scene) {
    scene = {
      sources: SOURCES,
      still: 10.74,
      draw(ctx, state) {
        render(ctx, state, label);
      },
    };
    sceneCache.set(label, scene);
  }
  return scene;
}

export default function KafaScene() {
  const { t } = useLang();
  const label = t.games.superShot;
  const scene = useMemo(() => getScene(label), [label]);
  return (
    <div
      className="relative h-[190px] overflow-hidden rounded-card"
      style={{ backgroundColor: '#1b5e2a' }}
    >
      <canvas aria-hidden="true" className="block h-full w-full" ref={useSceneCanvas(scene)} />
    </div>
  );
}
