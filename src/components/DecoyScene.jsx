import { useLang } from '../lib/i18n';
import { useSceneCanvas } from '../lib/useSceneCanvas';

const SOURCES = {
  terrain: '/games/decoy/terrain.webp',
  front: '/games/decoy/front.webp',
  units: '/games/decoy/units.webp',
  fog: '/games/decoy/fog.webp',
};

const MAP_W = 160;
const MAP_H = 50;
const TILE_N = MAP_W * MAP_H;
const SUB_W = MAP_W * 2;
const SUB_H = MAP_H * 2;
const LOOP = 16;
const RESET_START = 14.2;
const RESET_DUR = LOOP - RESET_START;
// Azaltılmış harekette tek karede blöf ifşası, cephe akışı, füze yayı ve gemi okunur.
const STILL_TIME = 9.05;
const TAU = Math.PI * 2;

const PAL = [
  [0, 0, 0],
  [242, 196, 107],
  [154, 92, 224],
  [86, 212, 224],
];

// Şehirler front.webp kara karolarına oturtuldu; ele geçirilen şehir sahibinin rengine döner.
const CITIES = [
  { tx: 63, ty: 27 },
  { tx: 89, ty: 27.5 },
  { tx: 110, ty: 32.5 },
];

const MISSILE_FROM = { tx: 65, ty: 25 };
const MISSILE_TO = { tx: 80, ty: 23 };
const SPY_CENTER = { tx: 92, ty: 15 };

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const mod = (x, n) => x - n * Math.floor(x / n);
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) ** 3;
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const mapCache = new WeakMap();
const vignetteCache = new WeakMap();

// front.webp harita verisini ve arazi parlaklığını bir kez okuyup yeniden kullan.
function getMapData(images) {
  let cache = mapCache.get(images.front);
  if (cache) return cache;

  const read = document.createElement('canvas');
  read.width = MAP_W;
  read.height = MAP_H;
  const rctx = read.getContext('2d', { willReadFrequently: true });
  rctx.drawImage(images.front, 0, 0, MAP_W, MAP_H);
  const fraw = rctx.getImageData(0, 0, MAP_W, MAP_H).data;

  rctx.clearRect(0, 0, MAP_W, MAP_H);
  rctx.drawImage(images.terrain, 0, 0, MAP_W, MAP_H);
  const traw = rctx.getImageData(0, 0, MAP_W, MAP_H).data;

  const baseOwner = new Uint8Array(TILE_N);
  const expVal = new Uint8Array(TILE_N);
  const atkVal = new Uint8Array(TILE_N);
  const lum = new Float32Array(TILE_N);
  const frontSparks = [];

  for (let i = 0; i < TILE_N; i++) {
    const p = i * 4;
    const owner = fraw[p] <= 3 ? fraw[p] : 0;
    baseOwner[i] = owner;
    expVal[i] = fraw[p + 1];
    atkVal[i] = fraw[p + 2];
    lum[i] = (traw[p] * 0.299 + traw[p + 1] * 0.587 + traw[p + 2] * 0.114) / 255;

    // Saldırı cephesindeki kıvılcımlar için seyrek ama deterministik örneklem.
    if (owner === 2 && fraw[p + 2] < 230 && hash(i * 1.37) < 0.045) {
      frontSparks.push({
        tx: (i % MAP_W) + 0.5,
        ty: ((i / MAP_W) | 0) + 0.5,
        code: fraw[p + 2],
        seed: i,
      });
    }
  }

  const terrCanvas = document.createElement('canvas');
  terrCanvas.width = SUB_W;
  terrCanvas.height = SUB_H;
  const terrCtx = terrCanvas.getContext('2d');
  const imgData = terrCtx.createImageData(SUB_W, SUB_H);

  cache = {
    baseOwner,
    expVal,
    atkVal,
    lum,
    frontSparks,
    own: new Uint8Array(TILE_N),
    flash: new Float32Array(TILE_N),
    terrCanvas,
    terrCtx,
    imgData,
  };
  mapCache.set(images.front, cache);
  return cache;
}

// Köşe vinyeti boyuta göre önbelleklenir; her karede degrade oluşturulmaz.
function getVignette(images, w, h) {
  let entry = vignetteCache.get(images);
  if (entry && entry.w === w && entry.h === h) return entry.canvas;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const c = canvas.getContext('2d');
  const r = Math.hypot(w * 0.58, h * 0.72);
  const g = c.createRadialGradient(w * 0.5, h * 0.5, r * 0.34, w * 0.5, h * 0.5, r);
  g.addColorStop(0, 'rgba(4,9,18,0)');
  g.addColorStop(0.75, 'rgba(4,9,18,0.14)');
  g.addColorStop(1, 'rgba(3,7,15,0.52)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  entry = { w, h, canvas };
  vignetteCache.set(images, entry);
  return canvas;
}

function expCodeAt(u) {
  const e = clamp(u / 4.6);
  return 4 + 251 * (e * 0.55 + e * e * 0.45);
}

function atkCodeAt(u) {
  if (u < 8.1) return -1;
  const a = clamp((u - 8.1) / 5.2);
  return 254 * Math.pow(a, 1.15);
}

function tileOwnerAt(data, tx, ty, expCode, atkCode) {
  const ix = clamp(Math.floor(tx), 0, MAP_W - 1);
  const iy = clamp(Math.floor(ty), 0, MAP_H - 1);
  const i = iy * MAP_W + ix;
  const base = data.baseOwner[i];
  if (!base || data.expVal[i] > expCode) return 0;
  if (base === 2 && atkCode >= 0 && data.atkVal[i] < 255 && data.atkVal[i] <= atkCode) return 1;
  return base;
}

function paintTerritory(data, u, expCode, atkCode, exposedAlpha) {
  const { baseOwner, expVal, atkVal, lum, own, flash, imgData, terrCtx } = data;
  const px = imgData.data;

  for (let i = 0; i < TILE_N; i++) {
    const base = baseOwner[i];
    if (!base) {
      own[i] = 0;
      flash[i] = 0;
      continue;
    }
    let o = 0;
    let fl = 0;
    if (expVal[i] <= expCode) {
      o = base;
      if (expVal[i] > 4) {
        const age = expCode - expVal[i];
        if (age < 24) fl = (1 - age / 24) ** 2;
      }
    }
    if (o === 2 && atkCode >= 0 && atkVal[i] < 255 && atkVal[i] <= atkCode) {
      o = 1;
      const age = atkCode - atkVal[i];
      if (age < 28) {
        const af = (1 - age / 28) ** 2;
        if (af > fl) fl = af;
      }
    }
    own[i] = o;
    flash[i] = fl;
  }

  const stripeShift = u * 3.2;

  for (let ty = 0; ty < MAP_H; ty++) {
    const row = ty * MAP_W;
    const subRow0 = ty * 2 * SUB_W;
    const subRow1 = subRow0 + SUB_W;
    for (let tx = 0; tx < MAP_W; tx++) {
      const i = row + tx;
      const oTL = (subRow0 + tx * 2) * 4;
      const oTR = oTL + 4;
      const oBL = (subRow1 + tx * 2) * 4;
      const oBR = oBL + 4;

      if (!baseOwner[i]) {
        px[oTL + 3] = 0;
        px[oTR + 3] = 0;
        px[oBL + 3] = 0;
        px[oBR + 3] = 0;
        continue;
      }

      const o = own[i];
      const oL = tx > 0 ? own[i - 1] : o;
      const oR = tx < MAP_W - 1 ? own[i + 1] : o;
      const oU = ty > 0 ? own[i - MAP_W] : o;
      const oD = ty < MAP_H - 1 ? own[i + MAP_W] : o;

      if (!o) {
        // Sahipsiz karoda komşu ulusun sınır parıltısı ince bir hare olarak sızar.
        if (!oL && !oR && !oU && !oD) {
          px[oTL + 3] = 0;
          px[oTR + 3] = 0;
          px[oBL + 3] = 0;
          px[oBR + 3] = 0;
        } else {
          const subs = [
            [oTL, oL || oU],
            [oTR, oR || oU],
            [oBL, oL || oD],
            [oBR, oR || oD],
          ];
          for (let k = 0; k < 4; k++) {
            const off = subs[k][0];
            const nb = subs[k][1];
            if (nb) {
              const pal = PAL[nb];
              px[off] = pal[0];
              px[off + 1] = pal[1];
              px[off + 2] = pal[2];
              px[off + 3] = nb === 1 ? 54 : 38;
            } else {
              px[off + 3] = 0;
            }
          }
        }
        continue;
      }

      const bL = tx > 0 ? baseOwner[i - 1] : 1;
      const bR = tx < MAP_W - 1 ? baseOwner[i + 1] : 1;
      const bU = ty > 0 ? baseOwner[i - MAP_W] : 1;
      const bD = ty < MAP_H - 1 ? baseOwner[i + MAP_W] : 1;

      const fL = bL !== 0 && oL !== o;
      const fR = bR !== 0 && oR !== o;
      const fU = bU !== 0 && oU !== o;
      const fD = bD !== 0 && oD !== o;

      const cL = bL === 0;
      const cR = bR === 0;
      const cU = bU === 0;
      const cD = bD === 0;

      const fTL = tx > 0 && ty > 0 && baseOwner[i - MAP_W - 1] !== 0 && own[i - MAP_W - 1] !== o;
      const fTR = tx < MAP_W - 1 && ty > 0 && baseOwner[i - MAP_W + 1] !== 0 && own[i - MAP_W + 1] !== o;
      const fBL = tx > 0 && ty < MAP_H - 1 && baseOwner[i + MAP_W - 1] !== 0 && own[i + MAP_W - 1] !== o;
      const fBR = tx < MAP_W - 1 && ty < MAP_H - 1 && baseOwner[i + MAP_W + 1] !== 0 && own[i + MAP_W + 1] !== o;

      let edge = 0;
      if (fL || fR || fU || fD) {
        edge = 1;
      } else if (
        fTL || fTR || fBL || fBR ||
        (tx > 1 && baseOwner[i - 2] !== 0 && own[i - 2] !== o) ||
        (tx < MAP_W - 2 && baseOwner[i + 2] !== 0 && own[i + 2] !== o) ||
        (ty > 1 && baseOwner[i - MAP_W * 2] !== 0 && own[i - MAP_W * 2] !== o) ||
        (ty < MAP_H - 2 && baseOwner[i + MAP_W * 2] !== 0 && own[i + MAP_W * 2] !== o)
      ) {
        edge = 0.56;
      }

      const pal = PAL[o];
      const me = o === 1;
      const shade = 0.44 + lum[i] * 1.18;
      let ir = Math.min(255, pal[0] * shade);
      let ig = Math.min(255, pal[1] * shade);
      let ib = Math.min(255, pal[2] * shade);
      let ia = 0.36 + edge * edge * 0.25 + (me ? 0.03 : 0);

      const fl = flash[i];
      if (fl > 0.01) {
        const mix = fl * 0.72;
        const fr = pal[0] * 0.42 + 255 * 0.58;
        const fg = pal[1] * 0.42 + 247 * 0.58;
        const fb = pal[2] * 0.42 + 224 * 0.58;
        ir += (fr - ir) * mix;
        ig += (fg - ig) * mix;
        ib += (fb - ib) * mix;
        ia = Math.min(0.88, ia + fl * 0.36);
      }

      const pulse = me ? 0.92 + 0.14 * Math.sin(u * 2.4 - (tx + ty) * 0.14) : 1;
      const br = Math.min(255, (me ? pal[0] + (255 - pal[0]) * 0.44 : pal[0] * 1.24 + 18) * pulse);
      const bg = Math.min(255, (me ? pal[1] + (255 - pal[1]) * 0.44 : pal[1] * 1.24 + 18) * pulse);
      const bb = Math.min(255, (me ? pal[2] + (255 - pal[2]) * 0.44 : pal[2] * 1.24 + 18) * pulse);
      const ba = me ? 248 : 234;

      const cr = pal[0] + (255 - pal[0]) * 0.32;
      const cg = pal[1] + (255 - pal[1]) * 0.32;
      const cb = pal[2] + (255 - pal[2]) * 0.32;
      const ia255 = Math.round(ia * 255);

      const corners = [
        [oTL, 0, 0, fL || fU || fTL, cL || cU],
        [oTR, 1, 0, fR || fU || fTR, cR || cU],
        [oBL, 0, 1, fL || fD || fBL, cL || cD],
        [oBR, 1, 1, fR || fD || fBR, cR || cD],
      ];

      for (let k = 0; k < 4; k++) {
        const [off, sx, sy, onBorder, onCoast] = corners[k];
        if (onBorder) {
          px[off] = br;
          px[off + 1] = bg;
          px[off + 2] = bb;
          px[off + 3] = ba;
        } else if (onCoast) {
          px[off] = cr;
          px[off + 1] = cg;
          px[off + 2] = cb;
          px[off + 3] = 165;
        } else {
          let r = ir;
          let g = ig;
          let b = ib;
          let a = ia255;
          // İfşa edilen blöf bölgesi oyundaki gibi diyagonal kırmızı taramayla işaretlenir.
          if (o === 2 && exposedAlpha > 0.01) {
            const diag = mod(tx * 2 + sx - (ty * 2 + sy) + stripeShift, 7);
            if (diag < 1.45) {
              const sm = 0.54 * exposedAlpha;
              r += (255 - r) * sm;
              g += (86 - g) * sm;
              b += (104 - b) * sm;
              a = Math.min(225, a + Math.round(48 * exposedAlpha));
            }
          }
          px[off] = r;
          px[off + 1] = g;
          px[off + 2] = b;
          px[off + 3] = a;
        }
      }
    }
  }

  terrCtx.putImageData(imgData, 0, 0);
}

function pillPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Türkçe İ/Ğ harfleri tarayıcıya bağlı bozulmasın diye small-caps elle ölçülüp çizilir.
function drawSmallCaps(ctx, text, cx, cy, size, fill) {
  const bigFont = `700 ${size.toFixed(1)}px Georgia, "Times New Roman", serif`;
  const smallFont = `700 ${(size * 0.78).toFixed(1)}px Georgia, "Times New Roman", serif`;
  const parts = [];
  let totalW = 0;

  for (const word of text.split(' ')) {
    if (parts.length) {
      ctx.font = smallFont;
      const sw = ctx.measureText(' ').width;
      parts.push({ s: ' ', font: smallFont, w: sw });
      totalW += sw;
    }
    const first = word[0].toLocaleUpperCase('tr-TR');
    const rest = word.slice(1).toLocaleUpperCase('tr-TR');
    ctx.font = bigFont;
    const fw = ctx.measureText(first).width;
    parts.push({ s: first, font: bigFont, w: fw });
    totalW += fw;
    if (rest) {
      ctx.font = smallFont;
      const rw = ctx.measureText(rest).width;
      parts.push({ s: rest, font: smallFont, w: rw });
      totalW += rw;
    }
  }

  const startX = cx - totalW / 2;
  const baseY = cy + size * 0.34;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.3, size * 0.25);
  ctx.strokeStyle = 'rgba(4, 7, 14, 0.86)';

  let x = startX;
  for (const p of parts) {
    ctx.font = p.font;
    ctx.strokeText(p.s, x, baseY);
    x += p.w;
  }
  ctx.fillStyle = fill;
  x = startX;
  for (const p of parts) {
    ctx.font = p.font;
    ctx.fillText(p.s, x, baseY);
    x += p.w;
  }
}

function shipPose(p) {
  const u = 1 - p;
  const p0x = 60;
  const p0y = 45.2;
  const p1x = 70;
  const p1y = 42.8;
  const p2x = 84;
  const p2y = 45.6;
  const tx = u * u * p0x + 2 * u * p * p1x + p * p * p2x;
  const ty = u * u * p0y + 2 * u * p * p1y + p * p * p2y;
  const dx = 2 * u * (p1x - p0x) + 2 * p * (p2x - p1x);
  const dy = 2 * u * (p1y - p0y) + 2 * p * (p2y - p1y);
  return { tx, ty, ang: Math.atan2(dy, dx) };
}

function drawWarship(ctx, images, toX, toY, u) {
  const p = lerp(0.08, 0.94, clamp(u / RESET_START));
  const pose = shipPose(p);
  const sx = toX(pose.tx);
  const sy = toY(pose.ty);
  const len = 28;
  const bh = 14;

  // Kıçtan açılan V biçimli dümen suyu ve pervane izi.
  ctx.save();
  ctx.lineCap = 'round';
  const backX = sx - Math.cos(pose.ang) * len * 1.55;
  const backY = sy - Math.sin(pose.ang) * len * 1.55;

  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const q = shipPose(Math.max(0, p - 0.018 - k * 0.013));
      const spread = 0.35 + k * 0.14;
      const wx = toX(q.tx - Math.sin(q.ang) * spread * side);
      const wy = toY(q.ty + Math.cos(q.ang) * spread * side);
      if (k === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    const g = ctx.createLinearGradient(sx, sy, backX, backY);
    g.addColorStop(0, 'rgba(232,247,255,0.44)');
    g.addColorStop(1, 'rgba(232,247,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.beginPath();
  for (let k = 0; k <= 8; k++) {
    const q = shipPose(Math.max(0, p - 0.02 - k * 0.012));
    const wx = toX(q.tx);
    const wy = toY(q.ty);
    if (k === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  const gc = ctx.createLinearGradient(sx, sy, backX, backY);
  gc.addColorStop(0, 'rgba(255,255,255,0.42)');
  gc.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = gc;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Suya düşen gölge, hafif takım parıltısı ve units.webp gemisi.
  const bob = Math.sin(u * 2.3) * 0.035;
  const heave = 1 + Math.sin(u * 1.8) * 0.02;
  ctx.translate(sx, sy);
  ctx.rotate(pose.ang + bob);
  ctx.scale(heave, heave);

  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
  aura.addColorStop(0, 'rgba(242,196,107,0.28)');
  aura.addColorStop(1, 'rgba(242,196,107,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(3,8,16,0.46)';
  ctx.beginPath();
  ctx.ellipse(1.4, 2.6, len * 0.46, bh * 0.28, 0, 0, TAU);
  ctx.fill();

  ctx.drawImage(images.units, 288, 0, 96, 48, -len / 2, -bh / 2, len, bh);
  ctx.restore();
}

function drawCities(ctx, images, data, toX, toY, expCode, atkCode) {
  const sz = 16;
  for (let i = 0; i < CITIES.length; i++) {
    const city = CITIES[i];
    const owner = tileOwnerAt(data, city.tx, city.ty, expCode, atkCode);
    if (!owner) continue;
    const cx = toX(city.tx);
    const cy = toY(city.ty);

    ctx.fillStyle = 'rgba(4,8,16,0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + sz * 0.36, sz * 0.42, sz * 0.18, 0, 0, TAU);
    ctx.fill();

    ctx.drawImage(images.units, (3 + owner - 1) * 48, 0, 48, 48, cx - sz / 2, cy - sz / 2, sz, sz);
  }
}

function drawFrontSparks(ctx, data, toX, toY, atkCode) {
  if (atkCode < 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < data.frontSparks.length; i++) {
    const sp = data.frontSparks[i];
    const age = (atkCode - sp.code) / 24;
    if (age <= 0 || age >= 1) continue;
    const sx = toX(sp.tx);
    const sy = toY(sp.ty);
    const a = (1 - age) * 0.9;
    for (let k = 0; k < 2; k++) {
      const ang = hash(sp.seed + k * 19) * TAU;
      const dist = (3 + hash(sp.seed + k * 31) * 6) * age;
      const r = (1.1 + hash(sp.seed + k * 7) * 0.8) * (1 - age * 0.5);
      ctx.fillStyle = k ? `rgba(255,244,205,${a})` : `rgba(242,196,107,${a})`;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSpyScan(ctx, toX, toY, u) {
  if (u < 4.55 || u > 6.55) return;
  const cx = toX(SPY_CENTER.tx);
  const cy = toY(SPY_CENTER.ty);

  if (u < 6.08) {
    const p = clamp((u - 4.55) / 1.45);
    ctx.save();
    ctx.translate(cx, cy);

    // İki eş merkezli radar halkası blöfün tarandığını gösterir.
    for (let k = 0; k < 2; k++) {
      const rp = clamp((p - k * 0.28) / 0.72);
      if (rp <= 0 || rp >= 1) continue;
      const r = 8 + easeOut(rp) * 42;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.strokeStyle = `rgba(127,227,255,${(1 - rp) * 0.72})`;
      ctx.lineWidth = 1.6 - rp * 0.7;
      ctx.stroke();
    }

    // Daralan kilit yayları.
    const lockR = lerp(34, 15, easeOut(p));
    ctx.rotate(u * 2.1);
    ctx.strokeStyle = `rgba(127,227,255,${Math.sin(p * Math.PI) * 0.9})`;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, lockR, -0.34, 0.34);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6.0 sn'de blöf kırılma halkası.
  if (u >= 5.98 && u <= 6.55) {
    const bp = clamp((u - 5.98) / 0.52);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 10 + easeOut(bp) * 34, 0, TAU);
    ctx.strokeStyle = `rgba(255,92,108,${(1 - bp) * 0.88})`;
    ctx.lineWidth = 2.2 * (1 - bp) + 0.5;
    ctx.stroke();
    ctx.restore();
  }
}

function arcPoint(ax, ay, bx, by, k, lift) {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5 - lift;
  const u = 1 - k;
  return {
    x: u * u * ax + 2 * u * k * mx + k * k * bx,
    y: u * u * ay + 2 * u * k * my + k * k * by,
  };
}

function drawMissileAndBlast(ctx, toX, toY, u) {
  const launch = 7.8;
  const impact = 9.6;
  if (u < launch || u > 13.4) return;

  const ax = toX(MISSILE_FROM.tx);
  const ay = toY(MISSILE_FROM.ty);
  const bx = toX(MISSILE_TO.tx);
  const by = toY(MISSILE_TO.ty);
  const lift = 38;

  if (u < impact) {
    const p = (u - launch) / (impact - launch);

    // Hedef nişangâhı.
    const r = 11.5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = 'rgba(255,200,120,0.09)';
    ctx.fill();
    ctx.rotate(u * 1.4);
    ctx.setLineDash([3.5, 2.5]);
    ctx.strokeStyle = 'rgba(246,212,138,0.88)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Duman izi (deterministik).
    ctx.save();
    for (let k = 0; k < 12; k++) {
      const tk = p - k * 0.042;
      if (tk <= 0) break;
      const pt = arcPoint(ax, ay, bx, by, tk, lift);
      const age = k / 12;
      const sr = 2 + age * 4.5;
      ctx.fillStyle = `rgba(210,214,224,${(1 - age) * 0.22})`;
      ctx.beginPath();
      ctx.arc(pt.x + (hash(k * 9) - 0.5) * 2.5, pt.y + (hash(k * 17) - 0.5) * 2.5, sr, 0, TAU);
      ctx.fill();
    }

    // Parlak füze yayı.
    ctx.globalCompositeOperation = 'lighter';
    const steps = 22;
    let prev = arcPoint(ax, ay, bx, by, Math.max(0, p - 0.58), lift);
    for (let k = 1; k <= steps; k++) {
      const f = k / steps;
      const tk = Math.max(0, p - 0.58 * (1 - f));
      const cur = arcPoint(ax, ay, bx, by, tk, lift);
      const fade = f * f;
      ctx.strokeStyle = `rgba(255,${176 + Math.round(fade * 68)},${110 + Math.round(fade * 95)},${0.08 + fade * 0.65})`;
      ctx.lineWidth = 0.9 + fade * 2.3;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(cur.x, cur.y);
      ctx.stroke();
      prev = cur;
    }

    const head = arcPoint(ax, ay, bx, by, p, lift);
    const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 11);
    glow.addColorStop(0, 'rgba(255,252,235,1)');
    glow.addColorStop(0.35, 'rgba(255,192,92,0.75)');
    glow.addColorStop(1, 'rgba(255,95,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 11, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Çarpma sonrası kontrollü yanık izi, ateş topu, şok halkası ve kıvılcımlar.
  const bt = u - impact;
  if (bt < 3.6) {
    const sa = clamp(1 - bt / 3.6) * 0.34;
    const sg = ctx.createRadialGradient(bx, by, 1, bx, by, 11);
    sg.addColorStop(0, `rgba(18,14,12,${sa})`);
    sg.addColorStop(0.65, `rgba(38,24,18,${sa * 0.55})`);
    sg.addColorStop(1, 'rgba(20,16,14,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, TAU);
    ctx.fill();
  }

  if (bt < 1.35) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (bt < 0.36) {
      const fa = 1 - bt / 0.36;
      const fg = ctx.createRadialGradient(bx, by, 0, bx, by, 24);
      fg.addColorStop(0, `rgba(255,255,244,${fa * 0.95})`);
      fg.addColorStop(0.38, `rgba(255,215,140,${fa * 0.55})`);
      fg.addColorStop(1, 'rgba(255,130,50,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(bx, by, 24, 0, TAU);
      ctx.fill();
    }

    if (bt < 0.95) {
      const fb = clamp(bt / 0.42);
      const fa = clamp(1 - bt / 0.95);
      const fr = 6 + fb * 10;
      const g2 = ctx.createRadialGradient(bx, by, 0, bx, by, fr);
      g2.addColorStop(0, `rgba(255,238,196,${fa * 0.95})`);
      g2.addColorStop(0.45, `rgba(255,148,58,${fa * 0.72})`);
      g2.addColorStop(1, 'rgba(180,45,20,0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(bx, by, fr, 0, TAU);
      ctx.fill();
    }

    for (let k = 0; k < 14; k++) {
      const life = 0.55 + hash(k * 13) * 0.45;
      if (bt >= life) continue;
      const kp = bt / life;
      const ang = (k / 14) * TAU + hash(k * 29) * 0.35;
      const dist = (12 + hash(k * 41) * 16) * easeOut(kp);
      const a = (1 - kp) * 0.9;
      ctx.fillStyle = k % 2 ? `rgba(255,226,145,${a})` : `rgba(255,155,75,${a})`;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(ang) * dist, by + Math.sin(ang) * dist, 1.5 * (1 - kp * 0.5), 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    if (bt < 1.15) {
      const rp = bt / 1.15;
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, 4 + easeOut(rp) * 24, 0, TAU);
      ctx.strokeStyle = `rgba(255,238,214,${(1 - rp) * 0.82})`;
      ctx.lineWidth = 2.1 * (1 - rp) + 0.5;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawBluffPill(ctx, cx, cy, words, exposed, pop, u) {
  const label = exposed ? words.real : words.broadcast;
  ctx.save();
  ctx.translate(cx, cy);
  if (pop > 0) {
    const sc = 1 + Math.sin(pop * Math.PI) * 0.16;
    ctx.scale(sc, sc);
  }

  ctx.font = '800 7.6px "Inter Variable", Inter, system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  const dotSpace = exposed ? 0 : 7;
  const pw = tw + 12 + dotSpace;
  const ph = 14;
  const x = -pw / 2;
  const y = -ph / 2;

  pillPath(ctx, x, y, pw, ph, 7);
  ctx.fillStyle = exposed ? 'rgba(34, 9, 16, 0.9)' : 'rgba(8, 12, 22, 0.86)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = exposed ? 'rgba(255, 92, 108, 0.92)' : 'rgba(186, 152, 245, 0.68)';
  ctx.stroke();

  if (!exposed) {
    const pulse = 0.55 + 0.45 * Math.sin(u * 5.2);
    ctx.fillStyle = `rgba(205, 174, 255, ${pulse})`;
    ctx.beginPath();
    ctx.arc(x + 7, 0, 2, 0, TAU);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = exposed ? '#ff8b95' : '#dfd4ff';
  ctx.fillText(label, dotSpace * 0.4, 0.5);
  ctx.restore();
}

function drawLabels(ctx, images, toX, toY, u, words) {
  // 1. Altın (oyuncu): fetihten sonra ağırlık merkezi sağa süzülür.
  const goldShift = easeOut(clamp((u - 9.4) / 3.8));
  const gx = toX(lerp(58.5, 72.5, goldShift));
  const gy = toY(lerp(18.5, 17.5, goldShift));
  const goldTroops = u < 4.6
    ? Math.round(lerp(24, 58, u / 4.6))
    : u < 8.1
      ? 58
      : u < 10.0
        ? Math.round(lerp(58, 46, (u - 8.1) / 1.9))
        : Math.round(lerp(46, 79, clamp((u - 10.0) / 3.4)));

  drawNationLabel(ctx, images, {
    cx: gx,
    cy: gy,
    crest: 0,
    crestSize: 18,
    name: 'Kumandan',
    nameSize: 11,
    nameColor: '#fff2cf',
    troops: `${goldTroops}K`,
    troopSize: 10.2,
    troopColor: '#fff2cf',
    alpha: 1,
  });

  // 2. Mor (blöfçü rakip): 6.0 sn'de yayınlanan sahte sayı gerçek zayıf sayıya döner.
  const purpleFade = 1 - clamp((u - 11.4) / 0.9);
  if (purpleFade > 0.01) {
    const retreat = easeOut(clamp((u - 9.9) / 2.2));
    const px = toX(lerp(93, 102, retreat));
    const py = toY(14.5);
    const exposed = u >= 6.0;
    const flipPop = exposed && u < 6.45 ? (u - 6.0) / 0.45 : 0;
    const fakeNum = Math.round(lerp(96, 184, clamp(u / 4.4)));
    const realNum = u < 8.2
      ? 26
      : Math.max(4, Math.round(lerp(26, 4, clamp((u - 8.2) / 3.4))));
    const glitch = u > 5.86 && u < 6.0 ? (Math.sin(u * 140) > 0 ? 1.8 : -1.8) : 0;

    drawNationLabel(ctx, images, {
      cx: px + glitch,
      cy: py,
      crest: 1,
      crestSize: 18,
      name: 'Gece Konseyi',
      nameSize: 10.6,
      nameColor: '#f4f1ea',
      troops: `${exposed ? realNum : fakeNum}K`,
      troopSize: 10.6,
      troopColor: exposed ? '#ff7a85' : '#ece7ff',
      troopPop: flipPop,
      alpha: purpleFade,
    });

    const pillAlpha = clamp((u - 2.1) / 0.45) * purpleFade;
    if (pillAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = pillAlpha;
      drawBluffPill(ctx, px, py + 28, words, exposed, flipPop, u);
      ctx.restore();
    }
  }

  // 3. Camgöbeği (güney rakibi): üçüncü güç dengesi.
  const cx = toX(98.5);
  const cy = toY(38.5);
  const cyanTroops = u < 4.6
    ? Math.round(lerp(19, 44, u / 4.6))
    : Math.round(lerp(44, 51, clamp((u - 4.6) / 9.2)));

  drawNationLabel(ctx, images, {
    cx,
    cy,
    crest: 2,
    crestSize: 16,
    name: 'Buz Hanedanlığı',
    nameSize: 10,
    nameColor: '#f4f1ea',
    troops: `${cyanTroops}K`,
    troopSize: 9.5,
    troopColor: 'rgba(240, 236, 226, 0.94)',
    alpha: 1,
  });
}

function drawNationLabel(ctx, images, cfg) {
  ctx.save();
  ctx.globalAlpha = cfg.alpha;
  const nameY = cfg.cy - 2;
  const numY = cfg.cy + 11.5;

  ctx.drawImage(
    images.units,
    cfg.crest * 48,
    0,
    48,
    48,
    cfg.cx - cfg.crestSize / 2,
    nameY - cfg.nameSize * 0.55 - cfg.crestSize - 1,
    cfg.crestSize,
    cfg.crestSize,
  );

  drawSmallCaps(ctx, cfg.name, cfg.cx, nameY, cfg.nameSize, cfg.nameColor);

  ctx.save();
  ctx.translate(cfg.cx, numY);
  if (cfg.troopPop > 0) {
    const s = 1 + Math.sin(cfg.troopPop * Math.PI) * 0.28;
    ctx.scale(s, s);
  }
  ctx.font = `700 ${cfg.troopSize.toFixed(1)}px "Inter Variable", Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(4, 7, 14, 0.84)';
  ctx.strokeText(cfg.troops, 0, 0);
  ctx.fillStyle = cfg.troopColor;
  ctx.fillText(cfg.troops, 0, 0);
  ctx.restore();

  ctx.restore();
}

function renderWorld(ctx, { w, h, images }, words, u) {
  const tilePx = Math.max(620 / MAP_W, h / MAP_H, w / MAP_W);
  const halfW = w / (2 * tilePx);
  const halfH = h / (2 * tilePx);
  const camX = clamp(81, halfW, MAP_W - halfW);
  const camY = clamp(25, halfH, MAP_H - halfH);
  const toX = (tx) => w * 0.5 + (tx - camX) * tilePx;
  const toY = (ty) => h * 0.5 + (ty - camY) * tilePx;

  const mx = toX(0);
  const my = toY(0);
  const mw = MAP_W * tilePx;
  const mh = MAP_H * tilePx;

  ctx.drawImage(images.terrain, mx, my, mw, mh);

  const data = getMapData(images);
  const expCode = expCodeAt(u);
  const atkCode = atkCodeAt(u);
  const exposedAlpha = clamp((u - 6.0) / 0.28);

  paintTerritory(data, u, expCode, atkCode, exposedAlpha);
  ctx.drawImage(data.terrCanvas, mx, my, mw, mh);

  drawWarship(ctx, images, toX, toY, u);
  drawCities(ctx, images, data, toX, toY, expCode, atkCode);
  drawFrontSparks(ctx, data, toX, toY, atkCode);
  drawSpyScan(ctx, toX, toY, u);
  drawMissileAndBlast(ctx, toX, toY, u);
  drawLabels(ctx, images, toX, toY, u, words);

  ctx.drawImage(getVignette(images, w, h), 0, 0, w, h);
}

function renderScene(ctx, state, words) {
  const { w, h, t, images } = state;
  const u = mod(t, LOOP);

  if (u < RESET_START) {
    renderWorld(ctx, state, words, u);
    return;
  }

  // Savaş sisi perdesi soldan sağa geçerken opak gövdesi yeni döngüye geçiş dikişini gizler.
  const p = clamp((u - RESET_START) / RESET_DUR);
  const fogW = Math.max(260, w * 0.68);
  const fogX = lerp(-fogW * 0.54, w + fogW * 0.54, p);

  if (fogX < w) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(0, fogX), 0, w - Math.max(0, fogX), h);
    ctx.clip();
    renderWorld(ctx, state, words, u);
    ctx.restore();
  }

  if (fogX > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, Math.min(w, fogX), h);
    ctx.clip();
    renderWorld(ctx, state, words, 0);
    ctx.restore();
  }

  const drift = Math.sin(p * Math.PI) * 6;
  ctx.drawImage(images.fog, fogX - fogW * 0.5, -10 - drift, fogW, h + 20);
}

const SCENES = new Map();

function sceneFor(words) {
  const key = `${words.broadcast}|${words.real}`;
  let scene = SCENES.get(key);
  if (!scene) {
    scene = {
      sources: SOURCES,
      still: STILL_TIME,
      draw(ctx, state) {
        renderScene(ctx, state, words);
      },
    };
    SCENES.set(key, scene);
  }
  return scene;
}

export default function DecoyScene() {
  const { t } = useLang();
  const scene = sceneFor(t.games.scenes.decoy);
  return (
    <div className="relative h-[190px] overflow-hidden rounded-card" style={{ backgroundColor: '#071525' }}>
      <canvas aria-hidden="true" className="block h-full w-full" ref={useSceneCanvas(scene)} />
    </div>
  );
}
