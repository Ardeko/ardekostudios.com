import { useSceneCanvas } from '../lib/useSceneCanvas';

const TAU = Math.PI * 2;
const LOOP = 16;
const ROAD_W = 14;
const CASING_W = 17.4;
const TILT = 0.035;
// Tahtadaki tüm gölgeler oyundaki tek ışık yönüne düşer.
const LIGHT_X = 0.29;
const LIGHT_Y = 0.957;

const PAPER = '#f4ead5';
const CREAM = '#fff6e2';
const GLASS = '#fff1cf';
const WHITE = '#fffdf6';
const INK = '#262a38';
const CAR_GLASS = '#2c3446';
const HEADLIGHT = '#fff3c4';
const ROAD = '#655f69';
const ROAD_SHADE = '#ddd1bb';
const TEAL = '#3fb8ab';
const CORAL = '#ee6c4d';
const AMBER = '#f4b942';
const MOTORWAY_DECK = '#46506e';
const MOTORWAY_DASH = 'rgba(255, 247, 230, 0.78)';
const MOTORWAY_RAMP = '#f0894f';
const SHORE = '#e6d5ae';
const SHORE_WALL = '#b8a47c';
const WATER_SHALLOW = '#b3dbf0';
const WATER_MID = '#91cae6';
const WATER_DEEP = '#78b4d4';
const PARK = '#a9ce8a';
const PARK_SHADE = '#88aa6e';
const PARK_LIT = '#bddc9f';
const TREE_DARK = '#4f8f5c';
const TREE_LIGHT = '#82bb6e';
const TREE_TOP = '#a8d38e';
const TREE_SHADOW = 'rgba(41, 56, 36, 0.21)';
const BADGE_FONT = '800 10.5px system-ui, -apple-system, sans-serif';
const POP_FONT = '800 13.5px system-ui, -apple-system, sans-serif';

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
};
const pop = (x) => {
  const u = clamp(x);
  return 1 + 2.8 * (u - 1) ** 3 + 1.8 * (u - 1) ** 2;
};
const hash = (i) => {
  const n = Math.sin(i * 128.37 + 42) * 43758.5453;
  return n - Math.floor(n);
};

function tint(color, amount) {
  const rgb = parseInt(color.slice(1), 16);
  return `rgb(${[16, 8, 0].map((shift) => {
    const ch = (rgb >> shift) & 255;
    return Math.round(ch + ((amount > 0 ? 255 : 0) - ch) * Math.abs(amount));
  }).join(',')})`;
}

function disc(c, x, y, r, color) {
  if (r <= 0) return;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = color;
  c.fill();
}

function box(c, x, y, w, h, r, color) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}

function poly(c, color, ...points) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function stroke(c, path, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(path);
}

// shadowBlur yerine katmanlı yumuşak gölge: her karede GPU maliyeti açmaz.
function shadeBox(c, x, y, w, h, r, blur) {
  for (let i = 1; i <= 4; i++) {
    const d = (blur * i) / 4;
    box(c, x - d, y - d, w + 2 * d, h + 2 * d, r + d, 'rgba(40, 28, 20, 0.055)');
  }
}

function shadeDisc(c, x, y, r, blur) {
  for (let i = 1; i <= 3; i++) {
    const d = (blur * i) / 3;
    disc(c, x, y, r + d, 'rgba(34, 28, 22, 0.065)');
  }
}

// Park ve tepe konturlarını oyundaki Chaikin yumuşatmasıyla yuvarlıyoruz.
function smoothClosed(pts, passes = 3) {
  let out = pts;
  for (let k = 0; k < passes; k++) {
    const next = [];
    for (let i = 0; i < out.length; i++) {
      const [ax, ay] = out[i];
      const [bx, by] = out[(i + 1) % out.length];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
      next.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    out = next;
  }
  return out;
}

function tracePoly(c, pts, ox = 0, oy = 0, scale = 1) {
  let cx = 0;
  let cy = 0;
  if (scale !== 1) {
    for (const [px, py] of pts) {
      cx += px;
      cy += py;
    }
    cx /= pts.length;
    cy /= pts.length;
  }
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = scale === 1 ? pts[i][0] : cx + (pts[i][0] - cx) * scale;
    const py = scale === 1 ? pts[i][1] : cy + (pts[i][1] - cy) * scale;
    if (i === 0) c.moveTo(px + ox, py + oy);
    else c.lineTo(px + ox, py + oy);
  }
  c.closePath();
}

// Yolu ve şeridi aynı yay uzunluğu tablosundan okuyoruz.
function route(start, ...segments) {
  const points = [[...start, 0]];
  let length = 0;
  for (const [cx, cy, x, y] of segments) {
    const [ax, ay] = points.at(-1);
    for (let i = 1; i <= 64; i++) {
      const t = i / 64;
      const u = 1 - t;
      const px = u * u * ax + 2 * t * u * cx + t * t * x;
      const py = u * u * ay + 2 * t * u * cy + t * t * y;
      const [lastX, lastY] = points.at(-1);
      length += Math.hypot(px - lastX, py - lastY);
      points.push([px, py, length]);
    }
  }
  function point(d) {
    let lo = 0;
    let hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid][2] < d) lo = mid;
      else hi = mid;
    }
    const [x, y, a] = points[lo];
    const [xx, yy, b] = points[hi];
    const f = b > a ? clamp((d - a) / (b - a)) : 0;
    return [x + f * (xx - x), y + f * (yy - y)];
  }
  function slice(from = 0, end = length) {
    const path = new Path2D();
    path.moveTo(...point(from));
    for (const [x, y, d] of points) {
      if (d >= end) break;
      if (d > from) path.lineTo(x, y);
    }
    path.lineTo(...point(end));
    return path;
  }
  return { start, length, point, slice, path: slice() };
}

// Çakışmasız doğrulanan ana yol geometrisi ve sefer çizelgesi.
const homes = [
  route([-82, 41], [-82, 66, -70, 82], [-58, 98, -38, 98], [-19, 98, 0, 98]),
  route([-82, 155], [-82, 130, -70, 114], [-58, 98, -38, 98], [-19, 98, 0, 98]),
  route([-35, 32], [-35, 58, -26, 77], [-16, 98, 0, 98]),
  route([-32, 155], [-32, 134, -24, 117], [-15, 98, 0, 98]),
];
const trunk = route([0, 98], [16, 98, 32, 98]);
const shops = [
  route([32, 98], [55, 98, 68, 119], [81, 140, 100, 140]),
  route([32, 98], [54, 98, 67, 73], [80, 48, 96, 48]),
];
const express = route([-35, 32], [-35, 55, -19, 58], [48, 71, 68, 119], [78, 140, 100, 140]);
const rampA = 31;
const rampB = express.length - 39;
const rampAPoint = express.point(rampA);
const rampBPoint = express.point(rampB);
const colors = [TEAL, CORAL];
const trips = [];

// Ortak kavşağa göre zamanlama, farklı uzunluktaki kolları eşit aralıkla birleştirir.
function trip(home, model, clock, arrival, back, speed, motorway = false) {
  const color = home % 2;
  const first = motorway ? 0 : homes[home].length;
  const last = motorway ? express.length : trunk.length + shops[color].length;
  trips.push({ home, color, model, clock, arrival, back, speed, first, last, motorway });
}

for (const [i, home] of [0, 1, 3, 2].entries()) {
  const at = 2.62 + i * 0.40;
  const end = trunk.length + shops[home % 2].length;
  trip(home, i, (t) => (t - at) * 101, at + end / 101, 5.10 + i * 0.29, 130);
}

// Kuyruğun başı yavaşlarken arkadaki araçlar sırayla yetişir.
function queue(t, i) {
  const slow = 8.99 + i * 0.24;
  const go = 10.06 + i * 0.13;
  const ramp = (u) => (u <= 0 ? 0 : u < 0.4 ? (u * u) / 0.8 : u - 0.2);
  return 16 - i * 21 + (t - 9) * 9 + 93 * (ramp(t - go) - ramp(slow - t));
}
for (const [i, home] of [1, 0, 3, 1].entries()) {
  const end = trunk.length + shops[home % 2].length;
  const arrival = 10.26 + i * 0.13 + (end - queue(10.26 + i * 0.13, i)) / 102;
  trip(home, (i + 2) % 5, (t) => queue(t, i), arrival, 12.62 + i * 0.27, 136);
}
for (let i = 0; i < 2; i++) {
  const at = 9.27 + i * 1.63;
  trip(2, i + 1, (t) => (t - at) * 108, at + express.length / 108, 13.77 + i * 0.37, 140, true);
}

const tealArrivals = trips.filter((r) => r.color === 0).map((r) => r.arrival).sort((a, b) => a - b);
const coralArrivals = trips.filter((r) => r.color === 1).map((r) => r.arrival).sort((a, b) => a - b);

function traffic(t) {
  const cars = [];
  for (const ride of trips) {
    const { home, color, first, last, motorway, back, speed } = ride;
    const returning = t >= back;
    const d = returning ? last - (t - back) * speed : ride.clock(t);
    if (d <= -first || d >= last) continue;
    const point = (s) => {
      if (motorway) return express.point(s);
      if (s < 0) return homes[home].point(first + s);
      if (s < trunk.length) return trunk.point(s);
      return shops[color].point(s - trunk.length);
    };
    const [ax, ay] = point(d - 5);
    const [bx, by] = point(d + 5);
    const angle = Math.atan2(by - ay, bx - ax) + (returning ? Math.PI : 0);
    const lane = 3.15 * smooth(Math.min(first + d, last - d) / 21);
    const [x, y] = point(d);
    cars.push({ ...ride, d, returning, angle, x: x + lane * Math.sin(angle), y: y - lane * Math.cos(angle) });
  }
  return cars;
}

// Nehir hattı: sağ kıyıda dar kartta bile görünür, geniş kartta yelkenliyle açılır.
const river = route(
  [162, -26],
  [154, 15, 156, 52],
  [158, 86, 162, 118],
  [165, 148, 152, 174],
  [144, 192, 140, 218],
);

// Geniş kartlarda yanlara taşan sakin mahalle yolları.
const westDecoRoad = route([-330, 74], [-282, 82, -260, 100], [-244, 114, -228, 112]);
const westDecoBranch = route([-262, 99], [-272, 122, -272, 148]);
const eastDecoRoad = route([266, 74], [292, 74, 314, 86], [332, 96, 354, 96]);

const GROVES = [
  {
    pts: smoothClosed([
      [0, 22], [14, 12], [29, 17], [43, 21], [54, 33],
      [51, 48], [37, 54], [24, 48], [10, 49], [-3, 38],
    ]),
    trees: [
      [10, 24, 5.4], [22, 22, 4.7], [38, 30, 5.8],
      [16, 35, 6.2], [30, 38, 5.0], [43, 41, 4.6],
    ],
  },
  {
    pts: smoothClosed([
      [2, 152], [16, 143], [32, 149], [48, 155], [51, 169],
      [38, 179], [21, 176], [6, 174], [-2, 164],
    ]),
    trees: [
      [13, 154, 5.4], [25, 157, 4.8], [39, 163, 5.2], [18, 166, 5.8],
    ],
  },
  {
    pts: smoothClosed([
      [-133, 86], [-118, 79], [-103, 88], [-101, 104], [-115, 114], [-131, 106],
    ]),
    trees: [
      [-120, 90, 5.4], [-110, 95, 4.6], [-122, 101, 5.0], [-113, 104, 4.3],
    ],
  },
  // Geniş kart kenar koruları.
  {
    pts: smoothClosed([
      [-194, 136], [-176, 127], [-156, 134], [-144, 148],
      [-154, 164], [-174, 166], [-192, 155],
    ]),
    trees: [
      [-178, 139, 5.8], [-164, 142, 4.9], [-182, 150, 5.0], [-167, 154, 5.6], [-154, 151, 4.5],
    ],
  },
  {
    pts: smoothClosed([
      [-276, 22], [-256, 15], [-240, 26], [-244, 45], [-264, 49], [-278, 38],
    ]),
    trees: [
      [-262, 27, 5.4], [-251, 31, 4.8], [-265, 38, 5.2],
    ],
  },
  {
    pts: smoothClosed([
      [194, 34], [212, 26], [231, 35], [236, 52], [220, 65], [200, 62], [190, 48],
    ]),
    trees: [
      [208, 38, 5.6], [221, 41, 4.9], [204, 49, 5.2], [217, 53, 5.8],
    ],
  },
  {
    pts: smoothClosed([
      [284, 128], [304, 120], [322, 132], [318, 151], [298, 156], [282, 145],
    ]),
    trees: [
      [298, 133, 5.5], [310, 138, 4.8], [295, 144, 5.2],
    ],
  },
];

const HILLS = [
  smoothClosed([
    [-214, 32], [-184, 22], [-152, 28], [-144, 48], [-162, 66], [-196, 68], [-218, 52],
  ]),
  smoothClosed([
    [198, 130], [234, 120], [268, 128], [276, 148], [258, 166], [220, 168], [194, 152],
  ]),
];

const HOUSES = [
  { x: -82, y: 39, color: TEAL, slots: 3, doorDx: 0, doorDy: 1 },
  { x: -82, y: 158, color: CORAL, slots: 2, doorDx: 0, doorDy: -1 },
  { x: -35, y: 31, color: TEAL, slots: 3, doorDx: 0, doorDy: 1 },
  { x: -32, y: 158, color: CORAL, slots: 2, doorDx: 0, doorDy: -1 },
];

const DESTS = [
  { x: 108, y: 136, color: TEAL, isTower: true },
  { x: 104, y: 48, color: CORAL, isTower: false },
];

function applyWorldTransform(c, w, h) {
  c.translate(w * 0.5, h * 0.5);
  c.rotate(TILT);
  c.translate(-16, -95);
}

// --- Bina ve araç çizimleri (oyundaki BoardBuildingArt / BoardCarArt portları) ---

function drawHouse(c, x, y, base, slots, scale = 1) {
  if (scale <= 0.01) return;
  const u = 0.72 * scale;
  c.save();
  c.translate(x, y);
  shadeBox(c, (-17 + LIGHT_X * 5) * u, (-10 + LIGHT_Y * 5) * u, 34 * u, 27 * u, 6 * u, 3.6 * u);
  poly(c, CREAM,
    0, -21 * u, 21 * u, -3 * u, 17.5 * u, 3 * u, 17.5 * u, 18 * u,
    -17.5 * u, 18 * u, -17.5 * u, 3 * u, -21 * u, -3 * u);
  poly(c, base,
    0, -16 * u, 15.5 * u, -2 * u, 15.5 * u, 16.2 * u, -15.5 * u, 16.2 * u, -15.5 * u, -2 * u);
  poly(c, tint(base, -0.13),
    -15.5 * u, 12.6 * u, 15.5 * u, 12.6 * u, 15.5 * u, 16.2 * u, -15.5 * u, 16.2 * u);
  poly(c, tint(base, -0.16),
    0, -19 * u, 0, -10 * u, -16.6 * u, 4.4 * u, -19.4 * u, -1.6 * u);
  poly(c, tint(base, -0.34),
    0, -19 * u, 19.4 * u, -1.6 * u, 16.6 * u, 4.4 * u, 0, -10 * u);
  box(c, -4.4 * u, 4 * u, 8.8 * u, 12.2 * u, [4 * u, 4 * u, 0, 0], GLASS);
  if (slots > 1) {
    for (let i = 0; i < slots; i++) {
      disc(c, (i - (slots - 1) * 0.5) * 5.4 * u, -4.4 * u, 1.9 * u, CREAM);
    }
  }
  c.restore();
}

function drawAwning(c, x, y, w, h, u, base, stripes) {
  const step = w / stripes;
  box(c, (x + 1) * u, (y + 3) * u, (w - 2) * u, (h + 1.5) * u, 3 * u, 'rgba(38, 42, 56, 0.20)');
  for (let i = 0; i < stripes; i++) {
    const tone = i % 2 === 1 ? CREAM : tint(base, -0.24);
    const sx = x + i * step;
    const rad = [
      i === 0 ? 2 * u : 0,
      i === stripes - 1 ? 2 * u : 0,
      step * 0.42 * u,
      step * 0.42 * u,
    ];
    box(c, sx * u, y * u, (step + 0.35) * u, h * u, rad, tone);
  }
}

function drawStorefront(c, x, y, w, h, u, base) {
  box(c, x * u, y * u, w * u, h * u, 2.4 * u, GLASS);
  const door = w * 0.17;
  box(c, (-door * 0.5 - 1.2) * u, y * u, (door + 2.4) * u, h * u, u, base);
  box(c, (-door * 0.5) * u, (y + 1.6) * u, door * u, (h - 1.6) * u, 1.4 * u, tint(base, -0.45));
}

function drawShop(c, x, y, base, scale = 1) {
  const u = 0.66 * scale;
  const rim = 1.7;
  c.save();
  c.translate(x, y);
  shadeBox(c, (-27 + LIGHT_X * 5) * u, (-20 + LIGHT_Y * 5) * u, 54 * u, 44 * u, 8 * u, 3.8 * u);
  box(c, (-27 - rim) * u, (-25 - rim) * u, (54 + rim * 2) * u, (50 + rim * 2) * u, 9 * u, CREAM);
  box(c, -27 * u, -25 * u, 54 * u, 50 * u, 8 * u, base);
  box(c, -27 * u, -25 * u, 54 * u, 26 * u, 8 * u, tint(base, 0.20));
  box(c, -22.5 * u, -20.5 * u, 45 * u, 17 * u, 5 * u, tint(base, 0.08));
  box(c, -17 * u, -15 * u, 12 * u, 7.6 * u, 2 * u, tint(base, -0.12));
  box(c, -17 * u, -16.2 * u, 12 * u, 6.2 * u, 2 * u, tint(base, 0.32));
  drawAwning(c, -27, -1, 54, 10, u, base, 7);
  drawStorefront(c, -21, 11, 42, 11, u, base);
  c.restore();
}

function drawTower(c, x, y, base, scale = 1) {
  const u = 0.64 * scale;
  const rim = 1.7;
  c.save();
  c.translate(x, y);
  shadeBox(c, (-31 + LIGHT_X * 5) * u, (-14 + LIGHT_Y * 5) * u, 62 * u, 42 * u, 8 * u, 3.8 * u);
  box(c, (-31 - rim) * u, (-8 - rim) * u, (62 + rim * 2) * u, (37 + rim * 2) * u, 8 * u, CREAM);
  box(c, (-17 - rim) * u, (-45 - rim) * u, (34 + rim * 2) * u, (50 + rim * 2) * u, 8 * u, CREAM);
  box(c, -31 * u, -8 * u, 62 * u, 37 * u, 7 * u, base);
  box(c, -31 * u, -8 * u, 62 * u, 17 * u, 7 * u, tint(base, 0.20));
  box(c, -12 * u, -6 * u, 34 * u, 12 * u, 5 * u, 'rgba(38, 42, 56, 0.16)');
  box(c, -17 * u, -45 * u, 34 * u, 48 * u, 6 * u, base);
  box(c, -17 * u, -45 * u, 34 * u, 15 * u, 6 * u, tint(base, 0.24));
  box(c, -12.5 * u, -41.5 * u, 25 * u, 8 * u, 3.5 * u, tint(base, 0.08));
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      box(c, (-12.6 + col * 9) * u, (-26 + row * 9.4) * u, 7 * u, 6 * u, 1.6 * u, GLASS);
    }
  }
  drawAwning(c, -31, 8, 62, 9, u, base, 9);
  drawStorefront(c, -25, 18.5, 50, 9, u, base);
  c.restore();
}

function drawBadge(c, x, y, count, ringFill, color, scale = 1) {
  const r = 8.9;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  shadeDisc(c, LIGHT_X * 1.4, LIGHT_Y * 1.4, r * 0.96, 2.2);
  disc(c, 0, 0, r, WHITE);
  const ring = r * 0.80;
  c.lineWidth = r * 0.21;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, ring, 0, TAU);
  c.strokeStyle = 'rgba(38, 42, 56, 0.13)';
  c.stroke();
  if (ringFill > 0.005) {
    c.beginPath();
    c.arc(0, 0, ring, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * clamp(ringFill));
    c.strokeStyle = tint(color, -0.12);
    c.stroke();
  }
  c.font = BADGE_FONT;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = INK;
  c.fillText(String(count), 0, 0.6);
  c.restore();
}

// Bağlı olmayan evin kapısından akan küçük beyaz oklar ("buradan bağla").
function drawDoorStub(c, x, y, dx, dy, t, alpha) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + dx * 8, y + dy * 8);
  c.lineTo(x + dx * 22, y + dy * 22);
  c.strokeStyle = WHITE;
  c.lineWidth = 12.6;
  c.stroke();
  c.strokeStyle = ROAD;
  c.lineWidth = 9.8;
  c.stroke();
  const angle = Math.atan2(dy, dx);
  for (let i = 0; i < 2; i++) {
    const phase = (t * 0.75 + i * 0.5) % 1;
    const dist = 11 + phase * 12;
    c.save();
    c.translate(x + dx * dist, y + dy * dist);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(-2.5, -2.5);
    c.lineTo(0.8, 0);
    c.lineTo(-2.5, 2.5);
    c.strokeStyle = `rgba(255, 253, 246, ${(Math.sin(phase * Math.PI) * 0.9).toFixed(3)})`;
    c.lineWidth = 1.6;
    c.stroke();
    c.restore();
  }
  c.restore();
}

function drawCar(c, car) {
  const l = 15.0;
  const w = 7.2;
  const g = 0.75;
  const color = colors[car.color];
  const roof = tint(color, 0.14);
  const body = (rx, ry, rw, rh, rear, front) => {
    box(c, rx * l - g, ry * w - g, rw * l + g * 2, rh * w + g * 2,
      [rear + g, front + g, front + g, rear + g], WHITE);
    box(c, rx * l, ry * w, rw * l, rh * w, [rear, front, front, rear], color);
  };
  const part = (rx, ry, rw, rh, rad, col) => box(c, rx * l, ry * w, rw * l, rh * w, rad, col);

  c.save();
  c.translate(car.x, car.y);
  c.rotate(car.angle);
  const shX = (LIGHT_X * Math.cos(car.angle) + LIGHT_Y * Math.sin(car.angle)) * 1.5;
  const shY = (-LIGHT_X * Math.sin(car.angle) + LIGHT_Y * Math.cos(car.angle)) * 1.5;
  shadeBox(c, -0.5 * l + shX, -0.5 * w + shY, l, w, w * 0.44, 1.8);

  if (car.model === 1) {
    body(-0.44, -0.5, 0.92, 1.0, w * 0.44, w * 0.36);
    part(-0.36, -0.36, 0.60, 0.72, w * 0.22, CAR_GLASS);
    part(-0.28, -0.38, 0.36, 0.76, w * 0.18, roof);
  } else if (car.model === 2) {
    body(-0.5, -0.5, 1.0, 1.0, w * 0.20, w * 0.30);
    part(0.20, -0.38, 0.16, 0.76, w * 0.12, CAR_GLASS);
    part(-0.45, -0.38, 0.62, 0.76, w * 0.10, roof);
    c.fillStyle = tint(color, -0.18);
    c.fillRect(-0.16 * l, -0.34 * w, 0.06 * l, 0.68 * w);
  } else if (car.model === 3) {
    body(-0.5, -0.5, 1.0, 1.0, w * 0.22, w * 0.36);
    part(-0.44, -0.36, 0.40, 0.72, w * 0.08, tint(color, -0.42));
    part(-0.02, -0.38, 0.32, 0.76, w * 0.18, CAR_GLASS);
    part(0.01, -0.38, 0.17, 0.76, w * 0.14, roof);
  } else if (car.model === 4) {
    body(-0.5, -0.5, 1.0, 1.0, w * 0.26, w * 0.30);
    part(-0.45, -0.38, 0.86, 0.76, w * 0.16, CAR_GLASS);
    part(-0.42, -0.30, 0.70, 0.60, w * 0.12, roof);
    part(-0.32, -0.17, 0.18, 0.34, w * 0.06, tint(color, -0.12));
    part(-0.04, -0.17, 0.18, 0.34, w * 0.06, tint(color, -0.12));
  } else {
    body(-0.5, -0.5, 1.0, 1.0, w * 0.34, w * 0.42);
    part(-0.32, -0.37, 0.58, 0.74, w * 0.24, CAR_GLASS);
    part(-0.20, -0.39, 0.30, 0.78, w * 0.16, roof);
  }

  disc(c, l * 0.45, -w * 0.29, w * 0.11, HEADLIGHT);
  disc(c, l * 0.45, w * 0.29, w * 0.11, HEADLIGHT);

  // Dönüşte taşınan teslimat rozeti: oyundaki tavan işareti.
  if (car.returning) {
    disc(c, -l * 0.15, 0, w * 0.39, INK);
    disc(c, -l * 0.15, 0, w * 0.32, WHITE);
    disc(c, -l * 0.15, 0, w * 0.16, tint(color, -0.10));
  }
  c.restore();
}

// --- Statik harita elemanları (tek seferde offscreen canvas'a çizilir) ---

function drawRiver(c) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  stroke(c, river.path, 41, SHORE);
  stroke(c, river.path, 32, SHORE_WALL);
  c.save();
  c.translate(1.5, 1.8);
  stroke(c, river.path, 31.2, WATER_SHALLOW);
  stroke(c, river.path, 24.4, WATER_MID);
  stroke(c, river.path, 15.8, WATER_DEEP);
  c.restore();
  c.restore();
}

function drawTree(c, x, y, r) {
  disc(c, x, y, r, TREE_DARK);
  disc(c, x - LIGHT_X * r * 0.24, y - LIGHT_Y * r * 0.24, r * 0.74, TREE_LIGHT);
  disc(c, x - LIGHT_X * r * 0.46 - r * 0.12, y - LIGHT_Y * r * 0.46, r * 0.31, TREE_TOP);
}

function drawGrove(c, grove) {
  tracePoly(c, grove.pts, LIGHT_X * 2.4, LIGHT_Y * 2.4);
  c.fillStyle = PARK_SHADE;
  c.fill();
  tracePoly(c, grove.pts);
  c.fillStyle = PARK;
  c.fill();
  tracePoly(c, grove.pts, -LIGHT_X * 1.1, -LIGHT_Y * 1.1, 0.84);
  c.fillStyle = PARK_LIT;
  c.fill();
  const sorted = [...grove.trees].sort((a, b) => a[1] - b[1]);
  for (const [tx, ty, r] of sorted) {
    disc(c, tx + LIGHT_X * r * 0.62, ty + LIGHT_Y * r * 0.62, r * 0.96, TREE_SHADOW);
  }
  for (const [tx, ty, r] of sorted) {
    drawTree(c, tx, ty, r);
  }
}

function drawHill(c, pts) {
  tracePoly(c, pts, LIGHT_X * 3.2, LIGHT_Y * 3.2);
  c.fillStyle = 'rgba(46, 40, 30, 0.14)';
  c.fill();
  tracePoly(c, pts);
  c.fillStyle = '#dfd2b8';
  c.fill();
  tracePoly(c, pts, -LIGHT_X * 0.8, -LIGHT_Y * 0.8, 0.92);
  c.fillStyle = '#eae0cc';
  c.fill();
  tracePoly(c, pts, LIGHT_X * 1.8, LIGHT_Y * 1.8, 0.64);
  c.fillStyle = 'rgba(46, 40, 30, 0.10)';
  c.fill();
  tracePoly(c, pts, -LIGHT_X * 0.6, -LIGHT_Y * 0.6, 0.63);
  c.fillStyle = '#e4d8bf';
  c.fill();
  tracePoly(c, pts, -LIGHT_X * 1.1, -LIGHT_Y * 1.1, 0.56);
  c.fillStyle = '#efe7d6';
  c.fill();
}

function drawPaperDetail(c) {
  // Kâğıt dokusu: sabit tohumlu hafif benekler, düz boya hissini kırar.
  for (let i = 0; i < 420; i++) {
    const x = -335 + hash(i * 3) * 695;
    const y = -22 + hash(i * 3 + 1) * 234;
    const r = 0.6 + hash(i * 3 + 2) * 1.3;
    disc(c, x, y, r, i % 3 === 0 ? 'rgba(255, 252, 242, 0.28)' : 'rgba(130, 112, 84, 0.055)');
  }
  // Çok hafif karo köşe noktaları ve küçük ot öbekleri (grid.gd).
  c.fillStyle = 'rgba(51, 43, 26, 0.11)';
  for (let x = -308; x <= 340; x += 44) {
    for (let y = 10; y <= 186; y += 44) {
      if (x > 130 && x < 185) continue;
      c.beginPath();
      c.arc(x, y, 0.95, 0, TAU);
      c.fill();
    }
  }
  c.strokeStyle = 'rgba(176, 162, 134, 0.68)';
  c.lineWidth = 1.15;
  c.lineCap = 'round';
  const tufts = [
    [-106, 62], [-108, 128], [-58, 132], [58, 28], [62, 164],
    [-146, 88], [-212, 164], [198, 96], [244, 34], [286, 108],
  ];
  for (const [tx, ty] of tufts) {
    for (let j = -1; j <= 1; j++) {
      c.beginPath();
      c.moveTo(tx + j * 1.9, ty);
      c.lineTo(tx + j * 3.1, ty - (3.8 - Math.abs(j) * 1.0));
      c.stroke();
    }
  }
}

// Geniş kartlarda yanlarda görünen sakin arka plan mahalleleri.
function drawOuterScenery(c) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.save();
  c.translate(LIGHT_X * 2.2, LIGHT_Y * 2.2);
  stroke(c, westDecoRoad.path, CASING_W, ROAD_SHADE);
  stroke(c, westDecoBranch.path, CASING_W, ROAD_SHADE);
  stroke(c, eastDecoRoad.path, CASING_W, ROAD_SHADE);
  c.restore();
  stroke(c, westDecoRoad.path, CASING_W, WHITE);
  stroke(c, westDecoBranch.path, CASING_W, WHITE);
  stroke(c, eastDecoRoad.path, CASING_W, WHITE);
  stroke(c, westDecoRoad.path, ROAD_W, ROAD);
  stroke(c, westDecoBranch.path, ROAD_W, ROAD);
  stroke(c, eastDecoRoad.path, ROAD_W, ROAD);
  c.restore();

  drawHouse(c, -226, 110, AMBER, 2);
  drawHouse(c, -272, 152, TEAL, 3);
  drawHouse(c, 264, 72, CORAL, 2);
}

// Boyut başına tek statik harita önbelleği (~1.9 MB üst sınır).
let staticCache = null;

function getStaticLayer(w, h, dpr) {
  if (staticCache && staticCache.w === w && staticCache.h === h && staticCache.dpr === dpr) {
    return staticCache.canvas;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);

  c.save();
  applyWorldTransform(c, w, h);
  drawPaperDetail(c);
  for (const pts of HILLS) drawHill(c, pts);
  drawRiver(c);
  for (const grove of GROVES) drawGrove(c, grove);
  drawOuterScenery(c);
  c.restore();

  // Kart kenarlarında çok hafif sıcak kâğıt vinyeti.
  const vig = c.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.42, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62);
  vig.addColorStop(0, 'rgba(90, 74, 52, 0)');
  vig.addColorStop(1, 'rgba(90, 74, 52, 0.13)');
  c.fillStyle = vig;
  c.fillRect(0, 0, w, h);

  staticCache = { w, h, dpr, canvas };
  return canvas;
}

// Kavşaklarda çift alfa bindirmeden temiz ısı gradyanı çizmek için küçük yardımcı tuval.
const HEAT_OX = -74;
const HEAT_OY = 16;
const HEAT_W = 176;
const HEAT_H = 164;
let heatCache = null;

function drawCongestionHeat(c, activePaths, heat, dpr) {
  if (heat <= 0.005) return;
  if (!heatCache || heatCache.dpr !== dpr) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(HEAT_W * dpr);
    canvas.height = Math.round(HEAT_H * dpr);
    heatCache = { dpr, canvas };
  }
  const hc = heatCache.canvas.getContext('2d');
  hc.setTransform(dpr, 0, 0, dpr, 0, 0);
  hc.globalCompositeOperation = 'source-over';
  hc.clearRect(0, 0, HEAT_W, HEAT_H);
  hc.translate(-HEAT_OX, -HEAT_OY);
  hc.lineCap = 'round';
  hc.lineJoin = 'round';
  hc.lineWidth = ROAD_W;
  hc.strokeStyle = '#fff';
  for (const p of activePaths) hc.stroke(p);

  hc.globalCompositeOperation = 'source-in';
  const grad = hc.createRadialGradient(14, 98, 6, 14, 98, 76);
  grad.addColorStop(0, `rgba(242, 122, 77, ${(0.94 * heat).toFixed(3)})`);
  grad.addColorStop(0.46, `rgba(235, 134, 92, ${(0.76 * heat).toFixed(3)})`);
  grad.addColorStop(0.76, `rgba(219, 164, 140, ${(0.34 * heat).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(219, 164, 140, 0)');
  hc.fillStyle = grad;
  hc.fillRect(HEAT_OX, HEAT_OY, HEAT_W, HEAT_H);
  hc.globalCompositeOperation = 'source-over';

  c.drawImage(heatCache.canvas, HEAT_OX, HEAT_OY, HEAT_W, HEAT_H);
}

// --- Canlı detaylar: dalgacıklar, yelkenli, kuşlar, bulut gölgesi ---

function drawRiverLife(c, t) {
  // Akıntı yönünde süzülen hafif parıltı çizgileri (16 sn'lik tam periyot).
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const phase = ((t / LOOP) + i / 6) % 1;
    const s = phase * river.length;
    const [x, y] = river.point(s);
    const [px, py] = river.point(Math.max(0, s - 4));
    const [nx, ny] = river.point(Math.min(river.length, s + 4));
    const a = Math.atan2(ny - py, nx - px);
    const sway = (hash(i + 17) - 0.5) * 11;
    const alpha = Math.sin(phase * Math.PI) * 0.34;
    c.save();
    c.translate(x - Math.sin(a) * sway, y + Math.cos(a) * sway);
    c.rotate(a);
    c.beginPath();
    c.moveTo(-6, 0);
    c.quadraticCurveTo(0, 1.4, 6, 0);
    c.strokeStyle = `rgba(255, 253, 246, ${alpha.toFixed(3)})`;
    c.lineWidth = 1.4;
    c.stroke();
    c.restore();
  }
  c.restore();

  // Yelkenli: alttan yukarı tek geçiş, uçlarda harita dışında erir.
  const boatU = t / LOOP;
  const s = (1 - boatU) * river.length;
  const [bx, by] = river.point(s);
  const [px, py] = river.point(Math.max(0, s - 5));
  const [nx, ny] = river.point(Math.min(river.length, s + 5));
  const angle = Math.atan2(py - ny, px - nx);
  const margin = Math.min(s, river.length - s) / 26;
  const alpha = clamp(margin);
  if (alpha <= 0.01) return;

  const u = 0.72;
  c.save();
  c.globalAlpha = alpha;
  c.translate(bx, by + Math.sin(t * 2.1) * 0.6);
  c.rotate(angle);
  for (const side of [-1, 1]) {
    const wake = c.createLinearGradient(-4 * u, 0, -26 * u, 0);
    wake.addColorStop(0, 'rgba(255, 255, 255, 0.70)');
    wake.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.strokeStyle = wake;
    c.lineWidth = 1.6 * u;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-4 * u, side * 3 * u);
    c.quadraticCurveTo(-15 * u, side * 5.5 * u, -26 * u, side * 8.8 * u);
    c.stroke();
  }
  const hull = (sc, ox, oy, col) => {
    poly(c, col,
      (12 * sc + ox) * u, oy * u,
      (6 * sc + ox) * u, (4.6 * sc + oy) * u,
      (-8 * sc + ox) * u, (4.4 * sc + oy) * u,
      (-9.5 * sc + ox) * u, oy * u,
      (-8 * sc + ox) * u, (-4.4 * sc + oy) * u,
      (6 * sc + ox) * u, (-4.6 * sc + oy) * u);
  };
  hull(1.02, 1.0, 2.8, 'rgba(25, 46, 72, 0.24)');
  hull(1.12, 0, 0, '#fffaf0');
  hull(0.90, 0, 0, '#b9744a');
  hull(0.56, -0.6, 0, '#dba06f');
  poly(c, '#fffaf0', 5.5 * u, 0, -1.5 * u, 9.5 * u, -5.0 * u, 8.5 * u, -1.5 * u, 0);
  poly(c, '#e9ddc8', 5.5 * u, 0, -1.5 * u, 0, -4.4 * u, -5.5 * u, -1.0 * u, -6.4 * u);
  disc(c, 0.4 * u, 0, 1.2 * u, '#5d4636');
  c.restore();
}

function drawBird(c, x, y, angle, flap, color, span) {
  const reach = span * (1 - 0.28 * Math.abs(flap));
  const bend = (u) => 0.16 * Math.sin(Math.abs(u) * Math.PI) - 0.42 * u * u * (1 - 0.25 * flap);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.strokeStyle = color;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i <= 10; i++) {
    const u = i / 5 - 1;
    const px = span * bend(u);
    const py = u * reach;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.lineWidth = span * 0.22;
  c.stroke();
  c.beginPath();
  c.moveTo(-span * 0.34, 0);
  c.lineTo(span * 0.26, 0);
  c.lineWidth = span * 0.20;
  c.stroke();
  c.restore();
}

function drawSkyLife(c, t) {
  // Çok yumuşak tek bulut gölgesi (döngü uçlarında kaybolur).
  const cloudU = (t - 1.2) / 13.6;
  if (cloudU > 0 && cloudU < 1) {
    const cx = -280 + cloudU * 580;
    const cy = 62 + cloudU * 56;
    const alpha = Math.sin(cloudU * Math.PI) * 0.048;
    for (const [ox, oy, r] of [[0, 0, 74], [38, -14, 52], [-42, 12, 48]]) {
      const g = c.createRadialGradient(cx + ox, cy + oy, 4, cx + ox, cy + oy, r);
      g.addColorStop(0, `rgba(34, 42, 58, ${alpha.toFixed(4)})`);
      g.addColorStop(1, 'rgba(34, 42, 58, 0)');
      c.fillStyle = g;
      c.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2);
    }
  }

  // Kısa martı sürüsü: V düzeninde süzülüp sahneden çıkar.
  const flockU = (t - 4.4) / 7.2;
  if (flockU <= 0 || flockU >= 1) return;
  const angle = 0.28;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const leadX = -250 + flockU * 560;
  const leadY = 18 + flockU * 165;
  const fade = Math.min(clamp(flockU / 0.12), clamp((1 - flockU) / 0.12));
  c.save();
  c.globalAlpha = fade;
  for (let i = 0; i < 4; i++) {
    const rank = Math.floor((i + 1) / 2);
    const flank = i % 2 === 0 ? -1 : 1;
    const bx = leadX - dx * rank * 15 - dy * flank * rank * 13;
    const by = leadY - dy * rank * 15 + dx * flank * rank * 13;
    const cycle = t * 1.2 + i * 1.4;
    const flap = Math.sin(cycle * 9) * smooth((Math.sin(cycle) - 0.1) / 0.4);
    drawBird(c, bx + LIGHT_X * 26, by + LIGHT_Y * 26, angle, flap, 'rgba(30, 36, 51, 0.14)', 7.6);
    drawBird(c, bx, by, angle, flap, 'rgba(60, 66, 86, 0.55)', 8.4);
    drawBird(c, bx, by, angle, flap, '#fdf9f1', 7.8);
  }
  c.restore();
}

// --- Otoyol ve geri bildirim efektleri ---

function drawRamp(c, x, y, scale) {
  if (scale <= 0.01) return;
  shadeDisc(c, x + LIGHT_X * 1.5, y + LIGHT_Y * 1.5, 9.6 * scale, 2.2);
  disc(c, x, y, 9.4 * scale, WHITE);
  disc(c, x, y, 7.5 * scale, MOTORWAY_RAMP);
  disc(c, x, y, 3.5 * scale, WHITE);
}

function drawMotorway(c, t) {
  const deckIn = smooth((t - 8.50) / 0.55);
  const deckOut = 1 - smooth((t - 15.32) / 0.40);
  const deckProg = deckIn * deckOut;

  const rampAIn = t >= 8.42 ? pop((t - 8.42) / 0.30) : 0;
  const rampAOut = 1 - smooth((t - 15.56) / 0.24);
  const rampAScale = rampAIn * rampAOut;

  const rampBIn = t >= 8.95 ? pop((t - 8.95) / 0.30) : 0;
  const rampBOut = 1 - smooth((t - 15.26) / 0.20);
  const rampBScale = rampBIn * rampBOut;

  if (deckProg > 0.005) {
    const deckPath = express.slice(rampA, rampA + (rampB - rampA) * deckProg);
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.save();
    c.translate(LIGHT_X * 7.6, LIGHT_Y * 7.6);
    stroke(c, deckPath, 17.6, 'rgba(30, 30, 41, 0.19)');
    c.restore();
    stroke(c, deckPath, 18.8, WHITE);
    stroke(c, deckPath, 14.8, MOTORWAY_DECK);
    c.setLineDash([7.5, 10.5]);
    c.lineDashOffset = -2;
    stroke(c, deckPath, 1.35, MOTORWAY_DASH);
    c.setLineDash([]);
    c.restore();
  }
  drawRamp(c, rampAPoint[0], rampAPoint[1], rampAScale);
  drawRamp(c, rampBPoint[0], rampBPoint[1], rampBScale);
}

function drawPenTip(c, x, y, alpha) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  shadeDisc(c, x + LIGHT_X * 1.4, y + LIGHT_Y * 1.4, 9.6, 2.4);
  disc(c, x, y, 9.6, WHITE);
  disc(c, x, y, 7.5, ROAD);
  disc(c, x, y, 2.7, WHITE);
  c.restore();
}

function drawLinkRing(c, x, y, color, dt) {
  if (dt <= 0 || dt >= 0.55) return;
  const u = dt / 0.55;
  const spread = 1 - (1 - u) ** 3;
  c.beginPath();
  c.arc(x, y, 16 + 13 * spread, 0, TAU);
  c.strokeStyle = color;
  c.globalAlpha = 0.82 * (1 - u);
  c.lineWidth = 3.4 * (1 - u) + 0.6;
  c.stroke();
  c.globalAlpha = 1;
}

function drawDust(c, x, y, dt) {
  if (dt <= 0 || dt >= 0.50) return;
  const u = dt / 0.50;
  const spread = 1 - (1 - u) ** 2.4;
  c.save();
  c.globalAlpha = 0.85 * (1 - u);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const px = x + side * (9 + (8 + 4.4 * row) * spread);
    const py = y + 8 - 3.0 * row * spread;
    const r = (4.4 - 0.8 * row) * (0.6 + 0.6 * spread) * (1 - u * 0.5);
    disc(c, px, py, r, WHITE);
  }
  c.restore();
}

function drawDeliveryFx(c, t) {
  for (const ride of trips) {
    const dt = t - ride.arrival;
    if (dt < 0 || dt > 0.95) continue;
    const dest = DESTS[ride.color];
    const color = colors[ride.color];

    if (dt < 0.42) {
      const u = dt / 0.42;
      const spread = 1 - (1 - u) ** 3;
      const turn = (dest.x * 0.37 + dest.y * 0.61) % TAU;
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6 + turn;
        const dist = 17 + 11 * spread;
        disc(c, dest.x + Math.cos(a) * dist, dest.y + Math.sin(a) * dist, 2.5 * (1 - u), tint(color, 0.14));
      }
    }

    const u = dt / 0.95;
    const rise = 1 - (1 - u) ** 3;
    const alpha = 1 - smooth((u - 0.58) / 0.42);
    const scale = 1 + 0.34 * Math.max(0, 1 - u * 6);
    const baseY = (dest.isTower ? dest.y - 31 : dest.y - 21) - rise * 21;

    c.save();
    c.globalAlpha = alpha;
    c.translate(dest.x, baseY);
    c.scale(scale, scale);
    c.font = POP_FONT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 4.2;
    c.strokeStyle = WHITE;
    c.strokeText('+1', 0, 0);
    c.fillStyle = tint(color, -0.22);
    c.fillText('+1', 0, 0);
    c.restore();
  }
}

function badgeState(arrivals, t) {
  let raw = 0;
  let lastDt = 99;
  for (const at of arrivals) {
    if (t >= at) {
      raw += 1;
      lastDt = Math.min(lastDt, t - at);
    }
  }
  // Döngü sonunda sayaç yumuşakça sıfırlanır; sert atlama olmaz.
  const resetU = smooth((t - 15.20) / 0.62);
  const count = t >= 15.52 ? 0 : raw;
  const ringFill = (raw / 6) * (1 - resetU);
  let scale = 1;
  if (lastDt < 0.32) {
    const u = lastDt / 0.32;
    scale = 1 + 0.38 * Math.sin(Math.PI * u) * (1 - 0.4 * u);
  } else if (t > 15.32 && t < 15.72) {
    scale = 1 - 0.22 * Math.sin(Math.PI * ((t - 15.32) / 0.40));
  }
  return { count, ringFill, scale };
}

function destPulse(arrivals, t) {
  let boost = 0;
  for (const at of arrivals) {
    const dt = t - at;
    if (dt >= 0 && dt < 0.28) {
      boost = Math.max(boost, Math.sin(Math.PI * (dt / 0.28)) * 0.06);
    }
  }
  return 1 + boost;
}

const SCENE = {
  sources: {},
  still: 10.15,
  draw(c, { w, h, t: rawT }) {
    if (w <= 0 || h <= 0) return;
    const t = ((rawT % LOOP) + LOOP) % LOOP;
    const dpr = Math.min(Math.max(Math.round((c.getTransform().a || 1) * 2) / 2, 1), 2);

    c.drawImage(getStaticLayer(w, h, dpr), 0, 0, w, h);

    c.save();
    applyWorldTransform(c, w, h);

    drawRiverLife(c, t);

    // 1. Aşama ve 4. Aşama yol/ev geçiş eğrileri (sefer saatleriyle çakışmaz).
    const road0Grow = smooth((t - 0.15) / 1.07);
    const road0Retract = 1 - smooth((t - 15.10) / 0.70);
    const road0Prog = road0Grow * road0Retract;

    const house3In = t >= 1.35 ? pop((t - 1.35) / 0.35) : 0;
    const house3Out = 1 - smooth((t - 15.42) / 0.42);
    const house3Scale = house3In * house3Out;

    const road3Grow = smooth((t - 1.75) / 0.73);
    const road3Retract = 1 - smooth((t - 14.85) / 0.57);
    const road3Prog = road3Grow * road3Retract;

    const feederGrow = smooth((t - 8.30) / 0.25);
    const feederRetract = 1 - smooth((t - 15.52) / 0.32);
    const feederProg = feederGrow * feederRetract;

    // Bağlanmamış evlerde kısa kapı girişi ve yön okları.
    const stub0Alpha = 1 - smooth((road0Prog - 0.02) / 0.12);
    drawDoorStub(c, HOUSES[0].x, HOUSES[0].y, HOUSES[0].doorDx, HOUSES[0].doorDy, t, stub0Alpha);
    const stub3Alpha = clamp(house3Scale) * (1 - smooth((road3Prog - 0.02) / 0.12));
    drawDoorStub(c, HOUSES[3].x, HOUSES[3].y, HOUSES[3].doorDx, HOUSES[3].doorDy, t, stub3Alpha);

    // Zemin yol ağı: gölge → beyaz şerit → asfalt (kavşaklarda temiz birleşme).
    const activeRoads = [homes[1].path, homes[2].path, trunk.path, shops[0].path, shops[1].path];
    if (road0Prog > 0.005) activeRoads.push(homes[0].slice(0, homes[0].length * road0Prog));
    if (road3Prog > 0.005) activeRoads.push(homes[3].slice(0, homes[3].length * road3Prog));
    if (feederProg > 0.005) activeRoads.push(express.slice(0, rampA * feederProg));

    const land0Bump = t >= 1.22 && t < 1.48 ? Math.sin(Math.PI * ((t - 1.22) / 0.26)) * 1.4 : 0;
    const land3Bump = t >= 2.48 && t < 2.74 ? Math.sin(Math.PI * ((t - 2.48) / 0.26)) * 1.4 : 0;

    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.save();
    c.translate(LIGHT_X * 2.2, LIGHT_Y * 2.2);
    for (const p of activeRoads) stroke(c, p, CASING_W, ROAD_SHADE);
    c.restore();
    for (const p of activeRoads) stroke(c, p, CASING_W, WHITE);
    if (land0Bump > 0) stroke(c, homes[0].path, CASING_W + land0Bump, WHITE);
    if (land3Bump > 0) stroke(c, homes[3].path, CASING_W + land3Bump, WHITE);
    for (const p of activeRoads) stroke(c, p, ROAD_W, ROAD);
    if (land0Bump > 0) stroke(c, homes[0].path, ROAD_W + land0Bump, ROAD);
    if (land3Bump > 0) stroke(c, homes[3].path, ROAD_W + land3Bump, ROAD);
    c.restore();

    // Tıkanıklık ısısı: kuyruk sıkışırken turuncuya ısınır, otoyol açılınca soğur.
    const heat = smooth((t - 8.15) / 1.15) * (1 - smooth((t - 10.45) / 1.65));
    drawCongestionHeat(c, activeRoads, heat, dpr);

    // Çizim ucu: yeni yol uzarken küçük yuvarlak kalem/parmak ucu eşlik eder.
    if (t > 0.14 && t < 1.32) {
      const [px, py] = homes[0].point(homes[0].length * road0Grow);
      const a = smooth((t - 0.14) / 0.10) * (1 - smooth((t - 1.20) / 0.12));
      drawPenTip(c, px, py, a);
    }
    if (t > 1.74 && t < 2.58) {
      const [px, py] = homes[3].point(homes[3].length * road3Grow);
      const a = smooth((t - 1.74) / 0.10) * (1 - smooth((t - 2.46) / 0.12));
      drawPenTip(c, px, py, a);
    }

    const cars = traffic(t);
    const isElevated = (car) => car.motorway && car.d >= 20 && car.d <= express.length - 22;

    for (const car of cars) {
      if (!isElevated(car)) drawCar(c, car);
    }

    // Binalar yukarıdan aşağı sıralanır; araçlar kapıdan temizce çıkıp girer.
    drawHouse(c, HOUSES[2].x, HOUSES[2].y, HOUSES[2].color, HOUSES[2].slots, 1);
    drawHouse(c, HOUSES[0].x, HOUSES[0].y, HOUSES[0].color, HOUSES[0].slots, 1);
    drawShop(c, DESTS[1].x, DESTS[1].y, DESTS[1].color, destPulse(coralArrivals, t));
    drawTower(c, DESTS[0].x, DESTS[0].y, DESTS[0].color, destPulse(tealArrivals, t));
    drawHouse(c, HOUSES[1].x, HOUSES[1].y, HOUSES[1].color, HOUSES[1].slots, 1);
    drawHouse(c, HOUSES[3].x, HOUSES[3].y, HOUSES[3].color, HOUSES[3].slots, house3Scale);

    // Lacivert üst geçit otoyolu ve üstünden akan araçlar.
    drawMotorway(c, t);
    for (const car of cars) {
      if (isElevated(car)) drawCar(c, car);
    }

    // Rozetler ve teslimat geri bildirimleri en üstte okunur.
    const tealBadge = badgeState(tealArrivals, t);
    const coralBadge = badgeState(coralArrivals, t);
    drawBadge(c, DESTS[0].x + 15.6, DESTS[0].y - 17.2, tealBadge.count, tealBadge.ringFill, TEAL, tealBadge.scale);
    drawBadge(c, DESTS[1].x + 15.6, DESTS[1].y - 15.2, coralBadge.count, coralBadge.ringFill, CORAL, coralBadge.scale);

    drawDust(c, HOUSES[3].x, HOUSES[3].y, t - 1.42);
    drawLinkRing(c, HOUSES[0].x, HOUSES[0].y, TEAL, t - 1.22);
    drawLinkRing(c, HOUSES[3].x, HOUSES[3].y, CORAL, t - 2.48);
    drawLinkRing(c, rampBPoint[0], rampBPoint[1], MOTORWAY_RAMP, t - 9.02);
    drawDeliveryFx(c, t);

    drawSkyLife(c, t);
    c.restore();
  },
};

export default function RushvilleScene() {
  return (
    <div className="relative h-[190px] overflow-hidden rounded-card" style={{ backgroundColor: PAPER }}>
      <canvas aria-hidden="true" className="block h-full w-full" ref={useSceneCanvas(SCENE)} />
    </div>
  );
}
