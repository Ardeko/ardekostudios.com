import { useSceneCanvas } from '../lib/useSceneCanvas';

const TAU = Math.PI * 2;
const LOOP_DUR = 16;
const HW = 29;
const CAR_SCALE = 0.92;
const Z_OVERVIEW = 0.52;
const Z_CLOSE = 0.92;
const STEP = 3;
const SIM_DT = 1 / 60;
const MAX_LANE = 14;
const PASS_LANE = 12;
const GRID_START = 16;
const GRID_STEP = 36;
const GRID_LANE = 11.5;
const GAP = 35;

// Faz zamanları (sn): çizim → şişme → ışıklar/yarış → bitiş → çözülme.
const T_DRAW_END = 2.35;
const T_INFLATE_START = 2.4;
const T_INFLATE_END = 3.55;
const T_LIGHTS_START = 3.35;
const T_GO = 4.6;
const T_FINISH = 13.05;
const T_DISSOLVE_START = 14.15;
const T_DISSOLVE_END = 15.15;
const T_ERASE_END = 15.92;

const PAL = {
  editorBg: '#17241a',
  grassBg: '#2d5a26',
  grassStripe: 'rgba(255,255,255,.034)',
  shoulder: '#b9a676',
  curbA: '#c9402c',
  curbB: '#ece8dc',
  edge: '#57554c',
  road: '#3a3934',
  line: 'rgba(238,230,218,.22)',
  amber: '#f2b300',
  amberBand: 'rgba(242,179,0,.18)',
  green: '#3ecf8e',
  red: '#d93c2a',
  panel: '#12140f',
  panelEdge: '#343829',
};

// Oyunun common.js vinilleriyle eşleşen, koyu asfaltta okunaklı 4 GT aracı.
const LIVERIES = [
  { id: 'renault', base: '#f5c400', pod: '#141414' },
  { id: 'ferrari', base: '#cc1e1e', pod: '#1a1210' },
  { id: 'mercedes', base: '#c5cdd1', pod: '#aeb6bb' },
  { id: 'cobalt', base: '#1568d8', pod: '#0c4799' },
];

// İki farklı pist: dönüş yönü ve kıvrımları zıt, ikisi de 270px merkezde kalır.
const TRACK_DEFS = [
  {
    id: 'gp',
    seed: 11,
    pond: { x: -78, y: 12, rx: 28, ry: 14 },
    pts: [
      [35, 98], [135, 98], [196, 42], [182, -46], [108, -96],
      [22, -36], [-64, -96], [-178, -66], [-194, 28], [-122, 98],
    ],
  },
  {
    id: 'tech',
    seed: 29,
    pond: { x: -88, y: -12, rx: 26, ry: 13 },
    pts: [
      [10, -96], [122, -96], [194, -42], [178, 52], [96, 98],
      [24, 42], [-52, 98], [-156, 86], [-196, -12], [-142, -96],
    ],
  },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const smootherstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const easeOutCubic = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const easeOutBack = (x) => {
  const t = clamp(x, 0, 1) - 1;
  return 1 + 2.4 * t * t * t + 1.4 * t * t;
};
const wrapA = (a) => {
  let r = a;
  while (r > Math.PI) r -= TAU;
  while (r < -Math.PI) r += TAU;
  return r;
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shadeHex(hex, p) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + Math.round((255 * p) / 100), 0, 255);
  const g = clamp(((n >> 8) & 0xff) + Math.round((255 * p) / 100), 0, 255);
  const b = clamp((n & 0xff) + Math.round((255 * p) / 100), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function rrp(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// Merkezcil Catmull-Rom: oyundaki pist motorunun aynısı, keskin düğüm üretmez.
function catmullClosed(pts, steps) {
  const out = [];
  const n = pts.length;
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5 || 1e-4;
  const mix = (a, b, wa, wb) => [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t0 = 0;
    const t1 = t0 + dist(p0, p1);
    const t2 = t1 + dist(p1, p2);
    const t3 = t2 + dist(p2, p3);
    for (let k = 0; k < steps; k++) {
      const t = t1 + ((t2 - t1) * k) / steps;
      const a1 = mix(p0, p1, (t1 - t) / (t1 - t0), (t - t0) / (t1 - t0));
      const a2 = mix(p1, p2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1));
      const a3 = mix(p2, p3, (t3 - t) / (t3 - t2), (t - t2) / (t3 - t2));
      const b1 = mix(a1, a2, (t2 - t) / (t2 - t0), (t - t0) / (t2 - t0));
      const b2 = mix(a2, a3, (t3 - t) / (t3 - t1), (t - t1) / (t3 - t1));
      out.push(mix(b1, b2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1)));
    }
  }
  return out;
}

function smoothRing(arr, r) {
  const n = arr.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += arr[(i + k + n) % n];
    out[i] = s / (2 * r + 1);
  }
  return out;
}

function buildCircuit(def) {
  const dense = catmullClosed(def.pts, 28);
  const m = dense.length;
  const cum = new Float64Array(m + 1);
  for (let i = 0; i < m; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % m];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const len = cum[m];
  const n = Math.round(len / STEP);
  const step = len / n;
  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  const ang = new Float32Array(n);
  const nx = new Float32Array(n);
  const ny = new Float32Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = i * step;
    while (cum[j + 1] < d) j++;
    const f = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    const a = dense[j];
    const b = dense[(j + 1) % m];
    xs[i] = a[0] + (b[0] - a[0]) * f;
    ys[i] = a[1] + (b[1] - a[1]) * f;
  }
  for (let i = 0; i < n; i++) {
    const p = (i - 1 + n) % n;
    const q = (i + 1) % n;
    ang[i] = Math.atan2(ys[q] - ys[p], xs[q] - xs[p]);
    nx[i] = -Math.sin(ang[i]);
    ny[i] = Math.cos(ang[i]);
  }
  const win = 5;
  let signedK = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    signedK[i] = wrapA(ang[(i + win) % n] - ang[(i - win + n) % n]) / (2 * win * step);
  }
  signedK = smoothRing(smoothRing(signedK, 6), 6);

  // Viraj hız profili ve geriye doğru frenleme geçişi.
  const vlim = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    vlim[i] = Math.min(340, Math.sqrt(195 / Math.max(Math.abs(signedK[i]), 1e-5)));
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const nv = vlim[(i + 1) % n];
      vlim[i] = Math.min(vlim[i], Math.sqrt(nv * nv + 2 * 210 * step));
    }
  }

  // Ağaç ve kayalar yol ve göletten güvenli uzaklıkta üretilir.
  const rnd = mulberry32(def.seed * 97 + 13);
  const deco = [];
  const nearRoad = (x, y, rad) => {
    const r2 = rad * rad;
    for (let i = 0; i < n; i += 2) {
      const dx = xs[i] - x;
      const dy = ys[i] - y;
      if (dx * dx + dy * dy < r2) return true;
    }
    return false;
  };
  let tries = 0;
  while (deco.length < 68 && tries++ < 5000) {
    const x = -630 + rnd() * 1260;
    const y = -215 + rnd() * 430;
    if (nearRoad(x, y, HW + 28)) continue;
    const pd = def.pond;
    if (pd && ((x - pd.x) / (pd.rx + 18)) ** 2 + ((y - pd.y) / (pd.ry + 18)) ** 2 < 1) continue;
    let tooClose = false;
    for (let q = 0; q < deco.length; q++) {
      if (Math.hypot(deco[q].x - x, deco[q].y - y) < 30) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    deco.push({ x, y, s: 0.72 + rnd() * 0.42, rock: rnd() < 0.22, delay: rnd() });
  }
  deco.sort((a, b) => a.y - b.y);

  // El çizimi fazında hafif organik titreme; pist kapanırken sıfırlanır.
  const wobble = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = (i / n) * TAU;
    const env = Math.sin((i / n) * Math.PI);
    wobble[i] = env * (Math.sin(p * 7 + def.seed) * 2.4 + Math.cos(p * 13 - def.seed) * 1.4);
  }

  const trk = { id: def.id, def, n, step, len, xs, ys, ang, nx, ny, curv: signedK, vlim, deco, wobble };
  trk.sim = simulateRace(trk);
  return trk;
}

function sampleAt(trk, s) {
  const f = s / trk.step;
  let i = Math.floor(f);
  const frac = f - i;
  i %= trk.n;
  if (i < 0) i += trk.n;
  const j = (i + 1) % trk.n;
  const a = trk.ang[i] + wrapA(trk.ang[j] - trk.ang[i]) * frac;
  return {
    x: trk.xs[i] + (trk.xs[j] - trk.xs[i]) * frac,
    y: trk.ys[i] + (trk.ys[j] - trk.ys[i]) * frac,
    a,
    nx: -Math.sin(a),
    ny: Math.cos(a),
    curv: trk.curv[i] + (trk.curv[j] - trk.curv[i]) * frac,
    vlim: trk.vlim[i] + (trk.vlim[j] - trk.vlim[i]) * frac,
  };
}

// Çakışmasız ve pist içi garantili deterministik yarış simülasyonu.
function simulateRace(trk) {
  const rnd = mulberry32(trk.def.seed * 313 + 7);
  const specs = [
    { top: 174, acc: 162, grip: 0.97, s: -GRID_START, lane: -GRID_LANE },
    { top: 182, acc: 176, grip: 1.03, s: -(GRID_START + GRID_STEP), lane: GRID_LANE }, // Kahraman (NOS geçişi)
    { top: 173, acc: 161, grip: 0.97, s: -(GRID_START + GRID_STEP * 2), lane: -GRID_LANE },
    { top: 170, acc: 158, grip: 0.96, s: -(GRID_START + GRID_STEP * 3), lane: GRID_LANE },
  ];
  const cars = specs.map((sp, id) => ({
    id,
    top: sp.top,
    acc: sp.acc,
    grip: sp.grip,
    s: sp.s,
    prevS: sp.s,
    v: 0,
    lane: sp.lane,
    laneVel: 0,
    drift: 0,
    braking: false,
    boosting: false,
    prevRear: null,
  }));

  const frames = [];
  const skids = [];
  const smokes = [];
  const sparks = [];

  let nosStarted = false;
  let nosDone = false;
  let nosStartTau = 0;
  let passTau = null;
  let finishTau = null;
  const maxSteps = Math.round(12 / SIM_DT);

  for (let step = 0; step <= maxSteps; step++) {
    const tau = step * SIM_DT;

    // 1) Sollama fazı: sarı iç şeritte kalır, kırmızı dış şeride çıkıp NOS basar.
    const c0 = cars[0];
    const c1 = cars[1];
    const inPassSetup = !nosDone && tau >= 3.4;
    if (inPassSetup && !nosStarted && tau >= 3.75 && Math.abs(c1.lane - c0.lane) >= 21) {
      nosStarted = true;
      nosStartTau = tau;
    }
    if (nosStarted && !nosDone) {
      const elapsed = tau - nosStartTau;
      if ((c1.s > c0.s + 48 && elapsed >= 1.45) || elapsed >= 2.05) {
        nosDone = true;
      }
    }
    if (passTau === null && c1.s >= c0.s) passTau = tau;

    // 2) Hız, frenleme ve yarış çizgisi güncellemesi.
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const pt = sampleAt(trk, c.s);
      const aheadPt = sampleAt(trk, c.s + 26);
      const boosting = i === 1 && nosStarted && !nosDone;
      c.boosting = boosting;

      const top = c.top * (boosting ? 1.38 : 1);
      const grip = c.grip * (boosting ? 1.26 : 1);
      let targetV = Math.min(top, pt.vlim * Math.sqrt(grip));
      if (finishTau !== null && tau > finishTau + 0.15) {
        targetV = Math.min(targetV, 118);
      }

      c.braking = c.v > targetV + 5.5 && tau > 0.4;
      const accel = c.acc * (boosting ? 1.85 : 1) * Math.max(0.32, 1 - c.v / (top * 1.08));
      const brakeRate = 290;
      if (c.v < targetV) c.v = Math.min(targetV, c.v + accel * SIM_DT);
      else c.v = Math.max(targetV, c.v - brakeRate * SIM_DT);
      c.prevS = c.s;
      c.s += c.v * SIM_DT;

      // İdeal yarış çizgisi: viraj içinde apekse yaklaşır, geçişte ayrı şeritte sabitlenir.
      let laneTarget = clamp(aheadPt.curv * 1080, -11.5, 11.5);
      if (inPassSetup) {
        if (i === 0) laneTarget = -PASS_LANE;
        else if (i === 1) laneTarget = PASS_LANE;
      } else if (nosDone && c1.s - c0.s < 42 && (i === 0 || i === 1)) {
        laneTarget = i === 0 ? -PASS_LANE : PASS_LANE;
      } else if (tau < 0.7) {
        laneTarget = specs[i].lane;
      }

      const maxLat = boosting ? 68 : 54;
      const dl = clamp(laneTarget - c.lane, -maxLat * SIM_DT, maxLat * SIM_DT);
      c.lane = clamp(c.lane + dl, -MAX_LANE, MAX_LANE);
      c.laneVel = dl / SIM_DT;
    }

    // 3) Kesin çakışmasızlık garantisi: boyuna güvenli aralık (sıçramasız).
    const order = cars.slice().sort((a, b) => b.s - a.s);
    for (let aIdx = 0; aIdx < order.length; aIdx++) {
      for (let bIdx = aIdx + 1; bIdx < order.length; bIdx++) {
        const front = order[aIdx];
        const back = order[bIdx];
        const ds = front.s - back.s;
        const dl = Math.abs(front.lane - back.lane);
        // Aralık orta çizgiden ölçülüyor; iç şeritte gerçek yol kısaldığı için
        // viraj sıkılaştıkça boyuna pay büyür. Araç asla geri çekilmez.
        const mid = sampleAt(trk, (front.s + back.s) / 2);
        const inner = Math.max(front.lane * mid.curv, back.lane * mid.curv, 0);
        const gap = GAP / Math.max(0.55, 1 - inner);
        if (ds < gap && dl < 21.5) {
          back.s = Math.max(back.prevS + back.v * SIM_DT * 0.35, front.s - gap);
          back.v = Math.min(back.v, front.v);
        }
      }
    }

    // 4) Dünya koordinatı, kayma açısı, lastik izi, duman ve NOS kıvılcımı.
    const snap = [];
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.lane = clamp(c.lane, -MAX_LANE, MAX_LANE);
      const pt = sampleAt(trk, c.s);
      const x = pt.x + pt.nx * c.lane;
      const y = pt.y + pt.ny * c.lane;
      const aLat = c.v * c.v * Math.abs(pt.curv);
      const driftGoal = clamp((aLat - 122) / 70, 0, 1);
      c.drift += (driftGoal - c.drift) * Math.min(1, SIM_DT * 8.5);

      const slipSign = pt.curv >= 0 ? 1 : -1;
      const steerAng = Math.atan2(c.laneVel, Math.max(c.v, 55)) * 0.85;
      const angle = pt.a + steerAng + slipSign * c.drift * 0.24;

      snap.push({
        x, y, angle,
        v: c.v,
        braking: c.braking,
        boosting: c.boosting,
        drift: c.drift,
      });

      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const rearDist = 9.2 * CAR_SCALE;
      const trackHalf = 7.2 * CAR_SCALE;
      const rx = x - ca * rearDist;
      const ry = y - sa * rearDist;
      const lx = rx + sa * trackHalf;
      const ly = ry - ca * trackHalf;
      const rrx = rx - sa * trackHalf;
      const rry = ry + ca * trackHalf;

      if ((c.drift > 0.24 || (c.braking && c.v > 130)) && c.prevRear) {
        const segLen = Math.hypot(lx - c.prevRear.lx, ly - c.prevRear.ly);
        if (segLen > 0.8 && segLen < 16) {
          const strength = c.drift > 0.24 ? 0.22 + c.drift * 0.16 : 0.18;
          skids.push({ x1: c.prevRear.lx, y1: c.prevRear.ly, x2: lx, y2: ly, tau, a: strength });
          skids.push({ x1: c.prevRear.rx, y1: c.prevRear.ry, x2: rrx, y2: rry, tau, a: strength });
        }
      }
      c.prevRear = { lx, ly, rx: rrx, ry: rry };

      if (c.drift > 0.34 && step % 3 === 0) {
        // Dış arka lastikten çıkan savrulma dumanı.
        const sx = slipSign > 0 ? lx : rrx;
        const sy = slipSign > 0 ? ly : rry;
        smokes.push({
          x: sx + (rnd() - 0.5) * 3,
          y: sy + (rnd() - 0.5) * 3,
          vx: -ca * 14 + (rnd() - 0.5) * 16,
          vy: -sa * 14 + (rnd() - 0.5) * 16,
          r: 2.8 + rnd() * 2.2,
          tau,
        });
      }

      if (c.boosting && step % 2 === 0) {
        const ex = x - ca * (15 * CAR_SCALE);
        const ey = y - sa * (15 * CAR_SCALE);
        sparks.push({
          x: ex + (rnd() - 0.5) * 2.5,
          y: ey + (rnd() - 0.5) * 2.5,
          vx: -ca * (48 + rnd() * 44) + (rnd() - 0.5) * 18,
          vy: -sa * (48 + rnd() * 44) + (rnd() - 0.5) * 18,
          tau,
          hot: rnd() < 0.45,
        });
      }
    }

    frames.push(snap);
    if (finishTau === null && c1.s >= trk.len) finishTau = tau;
    if (finishTau !== null && tau >= finishTau + 1.55) break;
  }

  return {
    frames,
    skids,
    smokes,
    sparks,
    finishTau: finishTau || 8.2,
    passTau: passTau || 4.7,
    maxTau: (frames.length - 1) * SIM_DT,
  };
}

function sampleSim(sim, tau) {
  const clamped = clamp(tau, 0, sim.maxTau);
  const f = clamped / SIM_DT;
  const i = Math.min(sim.frames.length - 2, Math.floor(f));
  const frac = f - i;
  const a = sim.frames[i];
  const b = sim.frames[i + 1];
  const out = new Array(a.length);
  for (let k = 0; k < a.length; k++) {
    const ca = a[k];
    const cb = b[k];
    out[k] = {
      x: lerp(ca.x, cb.x, frac),
      y: lerp(ca.y, cb.y, frac),
      angle: ca.angle + wrapA(cb.angle - ca.angle) * frac,
      v: lerp(ca.v, cb.v, frac),
      braking: frac < 0.5 ? ca.braking : cb.braking,
      boosting: frac < 0.5 ? ca.boosting : cb.boosting,
      drift: lerp(ca.drift, cb.drift, frac),
    };
  }
  return out;
}

const CIRCUITS = TRACK_DEFS.map(buildCircuit);

// Önbelleğe alınmış küçük statik sprite'lar ve pist dokusu.
let spriteCache = null;
const trackCache = new Map();
const TRACK_PAD_X = 295;
const TRACK_PAD_Y = 195;

function getSprites() {
  if (spriteCache) return spriteCache;
  const treeCv = document.createElement('canvas');
  treeCv.width = 56;
  treeCv.height = 56;
  const tc = treeCv.getContext('2d');
  tc.translate(28, 28);
  tc.scale(1.6, 1.6);
  tc.fillStyle = 'rgba(0,0,0,.22)';
  tc.beginPath();
  tc.ellipse(2, 4, 11, 7, 0, 0, TAU);
  tc.fill();
  const blobs = [
    [0, 0, 9, '#2a5423'], [-7, -3, 7, '#214019'], [7, -2, 7, '#35622c'],
    [-3, 6, 6.5, '#214019'], [4, 6, 6.5, '#2f5a27'], [0, -7, 6.5, '#35622c'],
  ];
  for (const b of blobs) {
    tc.fillStyle = b[3];
    tc.beginPath();
    tc.arc(b[0], b[1], b[2], 0, TAU);
    tc.fill();
  }

  const rockCv = document.createElement('canvas');
  rockCv.width = 40;
  rockCv.height = 40;
  const rc = rockCv.getContext('2d');
  rc.translate(20, 20);
  rc.scale(1.6, 1.6);
  rc.fillStyle = 'rgba(0,0,0,.2)';
  rc.beginPath();
  rc.ellipse(2, 3, 9, 5, 0, 0, TAU);
  rc.fill();
  rc.fillStyle = '#6f6c62';
  rc.beginPath();
  rc.moveTo(-8, 2);
  rc.lineTo(-5, -5);
  rc.lineTo(2, -7);
  rc.lineTo(8, -2);
  rc.lineTo(6, 4);
  rc.lineTo(-4, 5);
  rc.closePath();
  rc.fill();
  rc.fillStyle = 'rgba(255,255,255,.15)';
  rc.beginPath();
  rc.moveTo(-5, -5);
  rc.lineTo(2, -7);
  rc.lineTo(0, -2);
  rc.closePath();
  rc.fill();

  spriteCache = { tree: treeCv, rock: rockCv };
  return spriteCache;
}

function getTrackLayer(circuit, scaleKey) {
  const key = `${circuit.id}:${scaleKey}`;
  if (trackCache.has(key)) return trackCache.get(key);
  if (trackCache.size >= 4) trackCache.clear();

  const cv = document.createElement('canvas');
  cv.width = Math.round(TRACK_PAD_X * 2 * scaleKey);
  cv.height = Math.round(TRACK_PAD_Y * 2 * scaleKey);
  const c = cv.getContext('2d');
  c.setTransform(scaleKey, 0, 0, scaleKey, TRACK_PAD_X * scaleKey, TRACK_PAD_Y * scaleKey);

  // İç gölet.
  const pd = circuit.def.pond;
  if (pd) {
    c.fillStyle = PAL.shoulder;
    c.beginPath();
    c.ellipse(pd.x, pd.y, pd.rx + 5, pd.ry + 5, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#2f7fc0';
    c.beginPath();
    c.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.beginPath();
    c.ellipse(pd.x - pd.rx * 0.28, pd.y - pd.ry * 0.34, pd.rx * 0.36, pd.ry * 0.2, 0, 0, TAU);
    c.fill();
  }

  const { n, xs, ys, nx, ny } = circuit;
  const path = new Path2D();
  path.moveTo(xs[0], ys[0]);
  for (let i = 1; i < n; i++) path.lineTo(xs[i], ys[i]);
  path.closePath();

  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = PAL.shoulder;
  c.lineWidth = HW * 2 + 22;
  c.stroke(path);

  c.lineWidth = HW * 2 + 9;
  c.lineCap = 'butt';
  c.setLineDash([12, 12]);
  c.strokeStyle = PAL.curbA;
  c.stroke(path);
  c.lineDashOffset = 12;
  c.strokeStyle = PAL.curbB;
  c.stroke(path);
  c.setLineDash([]);
  c.lineDashOffset = 0;

  c.strokeStyle = PAL.edge;
  c.lineWidth = HW * 2 + 2;
  c.stroke(path);
  c.strokeStyle = PAL.road;
  c.lineWidth = HW * 2 - 2;
  c.stroke(path);

  // Asfalt benekleri (paintOnlineTrack ile aynı doku).
  const rnd = mulberry32(circuit.def.seed * 41 + 3);
  const specks = Math.round(circuit.len * 0.5);
  for (let k = 0; k < specks; k++) {
    const i = (rnd() * n) | 0;
    const off = (rnd() * 2 - 1) * (HW - 4);
    c.fillStyle = k & 1 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.10)';
    c.beginPath();
    c.arc(xs[i] + nx[i] * off, ys[i] + ny[i] * off, 0.6 + rnd() * 1.2, 0, TAU);
    c.fill();
  }

  c.setLineDash([15, 15]);
  c.strokeStyle = PAL.line;
  c.lineWidth = 1.8;
  c.stroke(path);
  c.setLineDash([]);

  // İki şeritli başlangıç grid kutuları.
  c.strokeStyle = 'rgba(240,236,224,.40)';
  c.lineWidth = 1.4;
  for (let g = 0; g < 4; g++) {
    const p = sampleAt(circuit, -(GRID_START + g * GRID_STEP));
    const lane = g % 2 ? GRID_LANE : -GRID_LANE;
    c.save();
    c.translate(p.x + p.nx * lane, p.y + p.ny * lane);
    c.rotate(p.a);
    c.strokeRect(-14, -9.5, 28, 19);
    c.restore();
  }

  // İki sütunlu start / bitiş damalı çizgisi.
  const sp = sampleAt(circuit, 0);
  const rows = 8;
  const sq = (HW * 2) / rows;
  c.save();
  c.translate(sp.x, sp.y);
  c.rotate(sp.a);
  for (let col = 0; col < 2; col++) {
    for (let r = 0; r < rows; r++) {
      c.fillStyle = (r + col) % 2 === 0 ? '#f4f2ec' : '#151410';
      c.fillRect(-sq + col * sq, -HW + r * sq, sq, sq);
    }
  }
  c.restore();

  trackCache.set(key, cv);
  return cv;
}

// ── Araç çizimi (common.js drawGt ile aynı geometri, shadowBlur yok) ──
function gtBodyPath(c) {
  c.beginPath();
  c.moveTo(14, -2);
  c.bezierCurveTo(14, -4.5, 11.5, -6.5, 8, -7);
  c.bezierCurveTo(4, -7.5, -4, -7.6, -8, -7.1);
  c.bezierCurveTo(-11.5, -6.6, -13.8, -4.8, -14, -2.5);
  c.bezierCurveTo(-14.3, -1, -14.3, 1, -14, 2.5);
  c.bezierCurveTo(-13.8, 4.8, -11.5, 6.6, -8, 7.1);
  c.bezierCurveTo(-4, 7.6, 4, 7.5, 8, 7);
  c.bezierCurveTo(11.5, 6.5, 14, 4.5, 14, 2);
  c.closePath();
}

function drawWheel(c, x, y) {
  c.fillStyle = '#0e0d0b';
  rrp(c, x - 3, y - 1.8, 6, 3.6, 1.2);
  c.fill();
  c.fillStyle = '#4a4740';
  c.beginPath();
  c.arc(x, y, 1, 0, TAU);
  c.fill();
}

function paintVinyl(c, liv) {
  const x0 = -14;
  const w = 28;
  const hw = 7;
  if (liv.id === 'ferrari') {
    c.fillStyle = '#1a1210';
    c.fillRect(x0, -hw, w * 0.62, hw * 0.4);
    c.fillRect(x0, hw * 0.6, w * 0.62, hw * 0.4);
    c.fillStyle = '#ffd100';
    c.fillRect(x0 + w * 0.2, -0.55, w * 0.58, 1.1);
  } else if (liv.id === 'renault') {
    c.fillStyle = '#141414';
    c.fillRect(x0, -hw, w * 0.55, hw * 0.4);
    c.fillRect(x0, hw * 0.6, w * 0.55, hw * 0.4);
  } else if (liv.id === 'mercedes') {
    c.fillStyle = 'rgba(20,40,48,.22)';
    c.fillRect(x0, -hw, w * 0.4, hw * 2);
    c.fillStyle = '#00d2be';
    c.fillRect(x0, -0.8, w, 1.6);
  } else {
    c.fillStyle = '#f2b300';
    c.fillRect(x0 + w * 0.72, -hw, w * 0.16, hw * 2);
    c.fillStyle = '#f4f2ec';
    c.fillRect(x0 + w * 0.65, -hw, w * 0.06, hw * 2);
  }
}

function drawGtCar(c, car, liv, t, alpha) {
  c.save();
  if (alpha < 1) c.globalAlpha = alpha;
  c.translate(car.x, car.y);
  c.scale(CAR_SCALE, CAR_SCALE);

  // NOS alevi ve ışıması.
  if (car.boosting) {
    c.save();
    c.rotate(car.angle);
    const flick = 0.78 + 0.22 * Math.sin(t * 58) * Math.cos(t * 37);
    const fLen = 14 + flick * 11;
    const glow = c.createRadialGradient(-16, 0, 1, -16, 0, 18);
    glow.addColorStop(0, 'rgba(255,170,55,.68)');
    glow.addColorStop(0.55, 'rgba(255,110,30,.24)');
    glow.addColorStop(1, 'rgba(255,110,30,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(-16, 0, 18, 0, TAU);
    c.fill();

    // Dış turuncu alev.
    c.fillStyle = 'rgba(255,120,24,.92)';
    c.beginPath();
    c.moveTo(-14, -3.4);
    c.quadraticCurveTo(-14 - fLen * 0.55, -2.5, -14 - fLen, 0);
    c.quadraticCurveTo(-14 - fLen * 0.55, 2.5, -14, 3.4);
    c.closePath();
    c.fill();

    // Orta sarı alev.
    c.fillStyle = '#ffe169';
    c.beginPath();
    c.moveTo(-14, -2.1);
    c.quadraticCurveTo(-14 - fLen * 0.45, -1.5, -14 - fLen * 0.76, 0);
    c.quadraticCurveTo(-14 - fLen * 0.45, 1.5, -14, 2.1);
    c.closePath();
    c.fill();

    // İç mavi-beyaz NOS çekirdeği.
    c.fillStyle = '#d4f6ff';
    c.beginPath();
    c.moveTo(-14, -1.1);
    c.lineTo(-14 - fLen * 0.46, 0);
    c.lineTo(-14, 1.1);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Far hüzmesi.
  c.save();
  c.rotate(car.angle);
  const hl = c.createRadialGradient(17, 0, 2, 17, 0, 24);
  hl.addColorStop(0, 'rgba(255,246,196,.18)');
  hl.addColorStop(1, 'rgba(255,246,196,0)');
  c.fillStyle = hl;
  c.beginPath();
  c.ellipse(20, 0, 22, 13, 0, 0, TAU);
  c.fill();
  c.restore();

  // Zemin gölgesi.
  c.save();
  c.translate(1.5, 2.5);
  c.rotate(car.angle);
  c.fillStyle = 'rgba(0,0,0,.30)';
  c.beginPath();
  c.ellipse(0, 0, 15.2, 8.2, 0, 0, TAU);
  c.fill();
  c.restore();

  c.save();
  c.rotate(car.angle);
  drawWheel(c, 9, -8);
  drawWheel(c, 9, 8);
  drawWheel(c, -9, -8);
  drawWheel(c, -9, 8);

  // shadowBlur yerine gövde altı yumuşak gölge katmanı.
  c.save();
  c.translate(0, 1.4);
  gtBodyPath(c);
  c.fillStyle = 'rgba(0,0,0,.26)';
  c.fill();
  c.restore();

  gtBodyPath(c);
  const gr = c.createLinearGradient(0, -7, 0, 7);
  gr.addColorStop(0, shadeHex(liv.base, -22));
  gr.addColorStop(0.32, shadeHex(liv.base, 22));
  gr.addColorStop(0.5, shadeHex(liv.base, 32));
  gr.addColorStop(0.68, shadeHex(liv.base, 22));
  gr.addColorStop(1, shadeHex(liv.base, -22));
  c.fillStyle = gr;
  c.fill();

  c.save();
  gtBodyPath(c);
  c.clip();
  paintVinyl(c, liv);
  c.restore();

  c.strokeStyle = 'rgba(0,0,0,.18)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(13, 0);
  c.lineTo(3, 0);
  c.stroke();

  c.fillStyle = shadeHex(liv.base, -36);
  rrp(c, -6.5, -5.6, 11, 11.2, 2.8);
  c.fill();
  c.fillStyle = 'rgba(28,38,52,.76)';
  rrp(c, -5.8, -4.7, 9.6, 9.4, 2.2);
  c.fill();
  c.fillStyle = 'rgba(200,225,240,.25)';
  rrp(c, -5.2, -3.8, 3.5, 7.6, 1.5);
  c.fill();

  // Yan aynalar ve farlar.
  c.fillStyle = liv.pod;
  rrp(c, 2, -8.8, 2.2, 1.8, 0.7);
  c.fill();
  rrp(c, 2, 7, 2.2, 1.8, 0.7);
  c.fill();
  c.fillStyle = '#fff6c4';
  rrp(c, 11.8, -5.6, 2.2, 2.2, 0.8);
  c.fill();
  rrp(c, 11.8, 3.4, 2.2, 2.2, 0.8);
  c.fill();

  // Fren lambaları: shadowBlur yerine radyal parlama.
  if (car.braking) {
    for (const by of [-3.9, 3.9]) {
      const bg = c.createRadialGradient(-14.4, by, 0.4, -14.4, by, 7.2);
      bg.addColorStop(0, 'rgba(255,68,51,.82)');
      bg.addColorStop(1, 'rgba(255,68,51,0)');
      c.fillStyle = bg;
      c.beginPath();
      c.arc(-14.4, by, 7.2, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#ff4433';
  } else {
    c.fillStyle = '#c0261a';
  }
  rrp(c, -14.2, -5, 1.8, 2.2, 0.5);
  c.fill();
  rrp(c, -14.2, 2.8, 1.8, 2.2, 0.5);
  c.fill();

  if (car.boosting) {
    c.strokeStyle = 'rgba(255,244,210,.55)';
    c.lineWidth = 1;
    gtBodyPath(c);
    c.stroke();
  }

  c.restore();
  c.restore();
}

// ── Arka plan ve geçiş çizimleri ──
function drawEditorBg(c, cam, w, h, alpha) {
  if (alpha <= 0) return;
  const hw = w / (2 * cam.z) + 30;
  const hh = h / (2 * cam.z) + 30;
  const x0 = cam.x - hw;
  const x1 = cam.x + hw;
  const y0 = cam.y - hh;
  const y1 = cam.y + hh;

  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = PAL.editorBg;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);

  const cell = 25;
  const gx0 = Math.floor(x0 / cell) * cell;
  const gy0 = Math.floor(y0 / cell) * cell;
  c.lineWidth = 1 / cam.z;
  for (let gx = gx0; gx <= x1; gx += cell) {
    c.strokeStyle = gx % 125 === 0 ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.032)';
    c.beginPath();
    c.moveTo(gx, y0);
    c.lineTo(gx, y1);
    c.stroke();
  }
  for (let gy = gy0; gy <= y1; gy += cell) {
    c.strokeStyle = gy % 125 === 0 ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.032)';
    c.beginPath();
    c.moveTo(x0, gy);
    c.lineTo(x1, gy);
    c.stroke();
  }
  c.restore();
}

function drawGrassBg(c, cam, w, h, alpha) {
  if (alpha <= 0) return;
  const hw = w / (2 * cam.z) + 40;
  const hh = h / (2 * cam.z) + 40;
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = PAL.grassBg;
  c.fillRect(cam.x - hw, cam.y - hh, hw * 2, hh * 2);

  // Oyundaki açılı çim şeritleri (Math.PI / 8).
  c.rotate(Math.PI / 8);
  c.fillStyle = PAL.grassStripe;
  for (let x = -880; x <= 880; x += 44) {
    c.fillRect(x, -620, 22, 1240);
  }
  c.restore();
}

function drawSketchStroke(c, circuit, startFrac, endFrac, wobbleAmt, alpha, snapK, showTip) {
  if (alpha <= 0) return;
  const { n, xs, ys, nx, ny, wobble } = circuit;
  const i0 = Math.floor(clamp(startFrac, 0, 1) * n);
  const i1 = Math.min(n, Math.floor(clamp(endFrac, 0, 1) * n));
  const closed = startFrac <= 0 && endFrac >= 0.999;

  c.save();
  c.globalAlpha = alpha;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (i1 - i0 >= 1) {
    c.beginPath();
    for (let k = i0; k <= i1; k++) {
      const q = k % n;
      const wOff = wobble[q] * wobbleAmt;
      const px = xs[q] + nx[q] * wOff;
      const py = ys[q] + ny[q] * wOff;
      if (k === i0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    if (closed) c.closePath();

    // Editördeki yarı saydam yol genişliği önizlemesi + altın merkez çizgi.
    c.strokeStyle = PAL.amberBand;
    c.lineWidth = HW * 2;
    c.stroke();
    c.strokeStyle = PAL.amber;
    c.lineWidth = 4.8;
    c.stroke();

    // Pist yön okları (editor.js drawTrack).
    if (closed) {
      const every = Math.max(12, Math.round(n / 10));
      c.fillStyle = 'rgba(242,179,0,.85)';
      for (let k = Math.round(every * 0.5); k < n - every * 0.25; k += every) {
        c.save();
        c.translate(xs[k], ys[k]);
        c.rotate(circuit.ang[k]);
        c.beginPath();
        c.moveTo(8, 0);
        c.lineTo(-6.2, -5.6);
        c.lineTo(-2.6, 0);
        c.lineTo(-6.2, 5.6);
        c.closePath();
        c.fill();
        c.restore();
      }
    }
  }

  // Başlangıç / kapanış düğümü (editor.js drawStroke).
  const sx = xs[0];
  const sy = ys[0];
  const near = endFrac > 0.86 && startFrac === 0;
  c.beginPath();
  c.arc(sx, sy, near ? 15 : 8.5, 0, TAU);
  c.fillStyle = near ? 'rgba(62,207,142,.35)' : 'rgba(62,207,142,.92)';
  c.fill();
  c.strokeStyle = PAL.green;
  c.lineWidth = 2.6;
  c.stroke();

  if (snapK > 0 && snapK < 1) {
    c.save();
    c.globalAlpha = alpha * (1 - snapK);
    c.strokeStyle = PAL.green;
    c.lineWidth = 3.2 * (1 - snapK * 0.5);
    c.beginPath();
    c.arc(sx, sy, 14 + snapK * 38, 0, TAU);
    c.stroke();
    c.restore();
  }

  // Çizim ucu imleci.
  if (showTip && endFrac > 0.005 && endFrac < 0.995) {
    const tip = sampleAt(circuit, endFrac * circuit.len);
    const tipIdx = Math.min(n - 1, Math.floor(endFrac * n));
    const wOff = wobble[tipIdx] * wobbleAmt;
    const tx = tip.x + tip.nx * wOff;
    const ty = tip.y + tip.ny * wOff;
    const g = c.createRadialGradient(tx, ty, 1, tx, ty, 14);
    g.addColorStop(0, 'rgba(255,244,194,.85)');
    g.addColorStop(0.5, 'rgba(242,179,0,.35)');
    g.addColorStop(1, 'rgba(242,179,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(tx, ty, 14, 0, TAU);
    c.fill();
    c.fillStyle = '#fff8dc';
    c.beginPath();
    c.arc(tx, ty, 4.2, 0, TAU);
    c.fill();
  }

  c.restore();
}

function drawInflatingTrack(c, circuit, k) {
  if (k <= 0.01) return;
  const { n, xs, ys } = circuit;
  const hw = HW * k;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(xs[0], ys[0]);
  for (let i = 1; i < n; i++) c.lineTo(xs[i], ys[i]);
  c.closePath();

  c.strokeStyle = PAL.shoulder;
  c.lineWidth = hw * 2 + 22 * k;
  c.stroke();

  if (k > 0.2) {
    c.lineWidth = hw * 2 + 9 * k;
    c.lineCap = 'butt';
    c.setLineDash([12, 12]);
    c.strokeStyle = PAL.curbA;
    c.stroke();
    c.lineDashOffset = 12;
    c.strokeStyle = PAL.curbB;
    c.stroke();
    c.setLineDash([]);
    c.lineDashOffset = 0;
  }

  c.strokeStyle = PAL.edge;
  c.lineWidth = Math.max(2, hw * 2 + 2 * k);
  c.stroke();
  c.strokeStyle = PAL.road;
  c.lineWidth = Math.max(1.2, hw * 2 - 2 * k);
  c.stroke();
  c.restore();
}

function drawDeco(c, circuit, cam, w, h, popK, alpha) {
  if (alpha <= 0 || popK <= 0) return;
  const sprites = getSprites();
  const hw = w / (2 * cam.z) + 34;
  const hh = h / (2 * cam.z) + 34;
  const minX = cam.x - hw;
  const maxX = cam.x + hw;
  const minY = cam.y - hh;
  const maxY = cam.y + hh;

  c.save();
  c.globalAlpha = alpha;
  for (let i = 0; i < circuit.deco.length; i++) {
    const d = circuit.deco[i];
    if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) continue;
    const local = clamp((popK - d.delay * 0.45) / 0.55, 0, 1);
    if (local <= 0) continue;
    const sc = d.s * easeOutBack(local);
    if (d.rock) {
      const sz = 25 * sc;
      c.drawImage(sprites.rock, d.x - sz / 2, d.y - sz / 2, sz, sz);
    } else {
      const sz = 35 * sc;
      c.drawImage(sprites.tree, d.x - sz / 2, d.y - sz / 2, sz, sz);
    }
  }
  c.restore();
}

function drawSkids(c, sim, tau, alpha) {
  if (alpha <= 0) return;
  const life = 4.6;
  c.save();
  c.lineCap = 'round';
  c.lineWidth = 2;
  for (let i = 0; i < sim.skids.length; i++) {
    const sk = sim.skids[i];
    if (sk.tau > tau) break;
    const age = tau - sk.tau;
    if (age >= life) continue;
    const a = sk.a * (1 - age / life) * alpha;
    if (a < 0.015) continue;
    c.strokeStyle = `rgba(8,7,5,${a.toFixed(3)})`;
    c.beginPath();
    c.moveTo(sk.x1, sk.y1);
    c.lineTo(sk.x2, sk.y2);
    c.stroke();
  }
  c.restore();
}

function drawSmokeAndSparks(c, sim, tau, alpha) {
  if (alpha <= 0) return;
  const smokeLife = 0.95;
  c.save();
  for (let i = 0; i < sim.smokes.length; i++) {
    const p = sim.smokes[i];
    if (p.tau > tau) break;
    const age = tau - p.tau;
    if (age >= smokeLife) continue;
    const f = age / smokeLife;
    const a = 0.36 * (1 - f) * alpha;
    c.fillStyle = `rgba(222,218,210,${a.toFixed(3)})`;
    c.beginPath();
    c.arc(p.x + p.vx * f * 0.48, p.y + p.vy * f * 0.48, p.r + f * 9.5, 0, TAU);
    c.fill();
  }

  const sparkLife = 0.28;
  for (let i = 0; i < sim.sparks.length; i++) {
    const sp = sim.sparks[i];
    if (sp.tau > tau) break;
    const age = tau - sp.tau;
    if (age >= sparkLife) continue;
    const f = age / sparkLife;
    const a = 0.9 * (1 - f) * alpha;
    c.fillStyle = sp.hot
      ? `rgba(180,242,255,${a.toFixed(3)})`
      : `rgba(255,${Math.round(185 - f * 85)},60,${a.toFixed(3)})`;
    c.beginPath();
    c.arc(sp.x + sp.vx * f * 0.26, sp.y + sp.vy * f * 0.26, 1.8 * (1 - f) + 0.5, 0, TAU);
    c.fill();
  }
  c.restore();
}

// Metinsiz F1 tarzı başlangıç ışıkları barı (üstte yolun dışında kalır).
function drawStartLights(c, w, u) {
  if (u < T_LIGHTS_START || u > 5.15) return;
  const enter = easeOutCubic(clamp((u - T_LIGHTS_START) / 0.28, 0, 1));
  const exit = smoothstep(4.78, 5.15, u);
  const y = lerp(-24, 5, enter) - exit * 30;
  const bw = 88;
  const bh = 18;
  const x = w / 2 - bw / 2;

  c.save();
  c.globalAlpha = 1 - exit;

  // Gövde gölgesi ve kutu.
  c.fillStyle = 'rgba(0,0,0,.38)';
  rrp(c, x + 1, y + 2.5, bw, bh, 5);
  c.fill();

  c.fillStyle = PAL.panel;
  rrp(c, x, y, bw, bh, 5);
  c.fill();

  // Üst kenarda ince tehlike şeridi aksanı.
  c.save();
  rrp(c, x, y, bw, 2.8, 2);
  c.clip();
  c.fillStyle = PAL.red;
  c.fillRect(x, y, bw, 3);
  c.fillStyle = PAL.amber;
  for (let sx = x - 6; sx < x + bw + 6; sx += 11) {
    c.beginPath();
    c.moveTo(sx, y);
    c.lineTo(sx + 5.5, y);
    c.lineTo(sx + 2.5, y + 3.5);
    c.lineTo(sx - 3, y + 3.5);
    c.closePath();
    c.fill();
  }
  c.restore();

  c.strokeStyle = PAL.panelEdge;
  c.lineWidth = 1.1;
  rrp(c, x, y, bw, bh, 5);
  c.stroke();

  const lightsOut = u >= T_GO;
  const goFlash = lightsOut ? 1 - smoothstep(T_GO, T_GO + 0.24, u) : 0;

  for (let i = 0; i < 5; i++) {
    const lx = x + 12 + i * 16;
    const ly = y + 10.6;
    const lit = !lightsOut && u >= 3.66 + i * 0.16;

    c.fillStyle = '#23261d';
    c.beginPath();
    c.arc(lx, ly, 4.4, 0, TAU);
    c.fill();

    if (lit) {
      const g = c.createRadialGradient(lx, ly, 0.8, lx, ly, 9.5);
      g.addColorStop(0, 'rgba(255,58,42,.72)');
      g.addColorStop(1, 'rgba(255,58,42,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(lx, ly, 9.5, 0, TAU);
      c.fill();

      c.fillStyle = '#ff3628';
      c.beginPath();
      c.arc(lx, ly, 3.5, 0, TAU);
      c.fill();

      c.fillStyle = 'rgba(255,215,205,.75)';
      c.beginPath();
      c.arc(lx - 1, ly - 1, 1.1, 0, TAU);
      c.fill();
    } else if (goFlash > 0) {
      const g = c.createRadialGradient(lx, ly, 0.8, lx, ly, 8);
      g.addColorStop(0, `rgba(62,207,142,${(0.6 * goFlash).toFixed(3)})`);
      g.addColorStop(1, 'rgba(62,207,142,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(lx, ly, 8, 0, TAU);
      c.fill();
      c.fillStyle = `rgba(62,207,142,${(0.85 * goFlash).toFixed(3)})`;
      c.beginPath();
      c.arc(lx, ly, 3.2, 0, TAU);
      c.fill();
    } else {
      c.fillStyle = '#141610';
      c.beginPath();
      c.arc(lx, ly, 3.2, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

// Bitiş çizgisi geçişinde damalı şerit ve konfeti parıltısı (metin yok).
function drawFinishWorldFx(c, circuit, u) {
  const age = u - T_FINISH;
  if (age < 0 || age > 0.95) return;
  const k = age / 0.95;
  const sp = sampleAt(circuit, 0);

  c.save();
  c.translate(sp.x, sp.y);
  c.globalAlpha = 1 - k;
  c.strokeStyle = PAL.amber;
  c.lineWidth = 4 * (1 - k * 0.6);
  c.beginPath();
  c.arc(0, 0, 14 + easeOutCubic(k) * 64, 0, TAU);
  c.stroke();

  const cols = ['#f4f2ec', '#f2b300', '#d93c2a', '#3ecf8e'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + (i % 2) * 0.14;
    const dist = (16 + (i % 3) * 14) * easeOutCubic(k) + 8;
    const px = Math.cos(a) * dist;
    const py = Math.sin(a) * dist;
    c.fillStyle = cols[i % cols.length];
    c.fillRect(px - 2.2, py - 2.2, 4.4 * (1 - k * 0.5), 4.4 * (1 - k * 0.5));
  }
  c.restore();
}

function drawFinishScreenFx(c, w, h, u) {
  const age = u - T_FINISH;
  if (age < 0 || age > 0.85) return;
  const fade = Math.sin(clamp(age / 0.85, 0, 1) * Math.PI);
  const flash = Math.max(0, 1 - age / 0.36);

  c.save();
  if (flash > 0) {
    c.fillStyle = `rgba(255,248,224,${(0.2 * flash * flash).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
  }

  // Üst ve alt kenarda damalı bayrak bandı.
  const sq = 7;
  const cols = Math.ceil(w / sq) + 3;
  const shift = age * 46;
  c.globalAlpha = fade * 0.86;
  for (const edgeY of [0, h - sq * 2]) {
    for (let r = 0; r < 2; r++) {
      for (let col = -1; col < cols; col++) {
        const px = col * sq - (shift % (sq * 2));
        c.fillStyle = (col + r) % 2 === 0 ? '#f4f2ec' : '#151410';
        c.fillRect(px, edgeY + r * sq, sq, sq);
      }
    }
  }
  c.restore();
}

function drawVignette(c, w, h) {
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.32)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

const SCENE = {
  sources: {},
  // Reduced-motion karesi: yakın takipte NOS sollaması ve viraj dumanı zirvede.
  still: 9.65,
  draw(ctx, { w, h, t }) {
    const loopIdx = Math.floor(t / LOOP_DUR);
    const trackIdx = ((loopIdx % CIRCUITS.length) + CIRCUITS.length) % CIRCUITS.length;
    const u = t - loopIdx * LOOP_DUR;
    const circuit = CIRCUITS[trackIdx];
    const sim = circuit.sim;

    // Yarış zamanı her pistte bitiş çizgisini tam T_FINISH anına oturtur.
    const timeScale = sim.finishTau / (T_FINISH - T_GO);
    const tau = u > T_GO ? (u - T_GO) * timeScale : 0;
    const cars = sampleSim(sim, tau);

    // Kamera: genel bakış → NOS sollamasına yakın takip → genel bakış.
    const passTime = T_GO + sim.passTau / timeScale;
    const zoomInStart = Math.max(5.9, passTime - 3.0);
    const zoomInEnd = zoomInStart + 1.15;
    const zoomOutStart = Math.min(11.35, passTime + 1.55);
    const zoomOutEnd = Math.min(12.55, zoomOutStart + 1.15);
    const followMix = smootherstep(zoomInStart, zoomInEnd, u) * (1 - smootherstep(zoomOutStart, zoomOutEnd, u));

    const hero = cars[1];
    const rival = cars[0];
    const leadX = Math.cos(hero.angle) * 16;
    const leadY = Math.sin(hero.angle) * 16;
    const focusX = hero.x * 0.64 + rival.x * 0.36 + leadX;
    const focusY = hero.y * 0.64 + rival.y * 0.36 + leadY;

    const cam = {
      x: lerp(0, focusX, followMix),
      y: lerp(0, focusY, followMix),
      z: lerp(Z_OVERVIEW, Z_CLOSE, followMix),
    };

    // Faz katsayıları.
    const bgGrassAlpha = smoothstep(2.55, 3.45, u) * (1 - smoothstep(14.15, 14.95, u));
    const editorAlpha = 1 - bgGrassAlpha;
    const inflateIn = easeOutCubic(clamp((u - T_INFLATE_START) / (T_INFLATE_END - T_INFLATE_START), 0, 1));
    const deflateOut = 1 - smootherstep(T_DISSOLVE_START, T_DISSOLVE_END, u);
    const roadInflate = u < T_DISSOLVE_START ? inflateIn : deflateOut;
    const fullTrackAlpha = smoothstep(3.12, 3.62, u) * (1 - smoothstep(14.08, 14.55, u));
    const decoPop = u < T_DISSOLVE_START
      ? clamp((u - 2.8) / 0.85, 0, 1)
      : 1 - smoothstep(14.1, 14.75, u);
    const carAlpha = smoothstep(3.45, 3.9, u) * (1 - smoothstep(13.85, 14.32, u));
    const dpr = (ctx.getTransform ? ctx.getTransform().a : 1) || 1;
    const texScale = dpr >= 1.5 ? 2 : 1.25;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -cam.y);

    // 1) Zemin: editör ızgarası ↔ çim.
    if (editorAlpha > 0.005) drawEditorBg(ctx, cam, w, h, editorAlpha);
    if (bgGrassAlpha > 0.005) drawGrassBg(ctx, cam, w, h, bgGrassAlpha);

    // 2) Pist: çizim çizgisi → şişen asfalt → dokulu tam pist → tekrar çizgi.
    if (u < T_INFLATE_START) {
      const drawP = smootherstep(0.06, T_DRAW_END, u);
      const wobbleAmt = 1 - smoothstep(1.95, T_DRAW_END, u);
      const snapK = clamp((u - 2.22) / 0.4, 0, 1);
      drawSketchStroke(ctx, circuit, 0, drawP, wobbleAmt, 1, snapK, true);
    } else if (u < T_DISSOLVE_START) {
      if (fullTrackAlpha < 0.999) {
        drawInflatingTrack(ctx, circuit, roadInflate);
      }
      if (fullTrackAlpha > 0.005) {
        const layer = getTrackLayer(circuit, texScale);
        ctx.save();
        ctx.globalAlpha = fullTrackAlpha;
        ctx.drawImage(layer, -TRACK_PAD_X, -TRACK_PAD_Y, TRACK_PAD_X * 2, TRACK_PAD_Y * 2);
        ctx.restore();
      }
      const sketchFade = 1 - smoothstep(2.5, 3.35, u);
      if (sketchFade > 0.005) {
        const snapK = clamp((u - 2.22) / 0.4, 0, 1);
        drawSketchStroke(ctx, circuit, 0, 1, 0, sketchFade, snapK, false);
      }
    } else {
      if (roadInflate > 0.01 && fullTrackAlpha < 0.999) {
        drawInflatingTrack(ctx, circuit, roadInflate);
      }
      if (fullTrackAlpha > 0.005) {
        const layer = getTrackLayer(circuit, texScale);
        ctx.save();
        ctx.globalAlpha = fullTrackAlpha;
        ctx.drawImage(layer, -TRACK_PAD_X, -TRACK_PAD_Y, TRACK_PAD_X * 2, TRACK_PAD_Y * 2);
        ctx.restore();
      }
      const sketchBack = smoothstep(14.3, 15.05, u);
      const eraseP = smootherstep(15.15, T_ERASE_END, u);
      if (sketchBack > 0.005 && eraseP < 0.995) {
        const endFade = 1 - smoothstep(15.72, T_ERASE_END, u);
        drawSketchStroke(ctx, circuit, eraseP, 1, 0, sketchBack * endFade, 0, false);
      }
    }

    // 3) Dekor (ağaçlar + kayalar), lastik izleri, araçlar, duman ve bitiş parıltısı.
    if (bgGrassAlpha > 0.005) {
      drawDeco(ctx, circuit, cam, w, h, decoPop, bgGrassAlpha);
    }
    if (carAlpha > 0.005) {
      const fxFade = 1 - smoothstep(13.85, 14.35, u);
      drawSkids(ctx, sim, tau, fxFade);
      for (let i = cars.length - 1; i >= 0; i--) {
        drawGtCar(ctx, cars[i], LIVERIES[i], t, carAlpha);
      }
      drawSmokeAndSparks(ctx, sim, tau, fxFade);
    }
    drawFinishWorldFx(ctx, circuit, u);
    ctx.restore();

    // 4) Ekran uzayı katmanları: hafif vinyet, başlangıç ışıkları ve bitiş daması.
    drawVignette(ctx, w, h);
    drawStartLights(ctx, w, u);
    drawFinishScreenFx(ctx, w, h, u);
  },
};

export default function ApexScene() {
  return (
    <div className="relative h-[190px] overflow-hidden rounded-card" style={{ backgroundColor: PAL.editorBg }}>
      <canvas aria-hidden="true" className="block h-full w-full" ref={useSceneCanvas(SCENE)} />
    </div>
  );
}
