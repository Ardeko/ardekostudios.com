import { useSceneCanvas } from '../lib/useSceneCanvas';

const RUNS = [
  { bg: 'bg_meadow', train: 'classic', lane: -1, wrong: 1, bed: '#c9a77c', edge: '#9a7850' },
  { bg: 'bg_kapadokya', train: 'lokum', lane: 1, wrong: 0, bed: '#b98a66', edge: '#8a5f42' },
  { bg: 'bg_kar', train: 'ghost', lane: 0, wrong: -1, bed: '#9aa3b5', edge: '#6c768c', night: true },
];
const assets = ['coin', 'sign', 'tunnel', 'lever',
  ...RUNS.flatMap(({ bg, train }) => [bg, 'loco_' + train, 'wagon_' + train])];
const lanes = [-1, 0, 1];
const middle = 115;
const gap = 52;
const laneY = lane => middle + lane * gap;
const clamp = x => Math.max(0, Math.min(1, x));
const hash = n => {
  const value = Math.sin(n * 78.233 + 3.41) * 43758.5453;
  return value - Math.floor(value);
};
const pop = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function shadow(c, x, y, radius) {
  c.save();
  c.translate(x, y);
  c.scale(radius, 5);
  glow(c, 0, 0, 1, '#26170ec9');
  c.restore();
}

function tracks(c, { w, fork, span, run }) {
  const lines = lanes.map(l => [-10, laneY(l), w + 10, laneY(l)]);
  for (const l of [-1, 1]) lines.push([fork, middle, fork + span, laneY(l)]);
  const stroke = (segments, width, color, offset = 0) => {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const [x, y, end, bottom] of segments) {
      c.moveTo(x, y + offset);
      c.lineTo(end, bottom + offset);
    }
    c.stroke();
  };
  c.lineCap = 'round';
  stroke(lines, 19, '#261b1640', 3.5);
  stroke(lines, 18, run.edge, 1.4);
  stroke(lines, 16, run.bed);
  const rails = [];
  for (const [x, y, end, bottom] of lines) {
    const len = Math.hypot(end - x, bottom - y);
    const dx = (end - x) / len;
    const dy = (bottom - y) / len;
    for (let i = 0; i < len; i += 3) {
      const n = i + y;
      const off = hash(n) * 15 - 7.5;
      dot(c, x + dx*i - dy*off, y + dy*i + dx*off, .6 + hash(n+1),
        hash(n+2) < .5 ? '#fff4dc69' : '#462d1940');
    }
    for (let i = dy ? 16 : 5; i < len - (dy ? 12 : 0); i += 10) {
      const a = x + dx*i, b = y + dy*i;
      const u = dy * 6.4 + hash(i+y) - .5, v = dx * (6 + hash(i+y+1));
      const tie = [[a-u, b+v, a+u, b-v]];
      stroke(tie, 4, '#4a2f1f', 1);
      stroke(tie, 3.6, '#84583a');
      stroke(tie, 1.3, '#ffddb654', -.7);
    }
    // İç ve dış raylar çatala boşluksuz otursun.
    for (const o of [-4, 4]) {
      const shift = -o * dy / (1 + dx);
      rails.push([x+shift, y+o, end+shift, bottom+o]);
    }
  }
  stroke(rails, 3, '#474c58', .8);
  stroke(rails, 2.3, '#aeb8c8');
  stroke(rails, .9, '#f2f6fc', -.5);
}

const layers = new WeakMap();

function scenery(s) {
  const { w, h, images, run, portals } = s;
  let cache = layers.get(images);
  if (!cache || cache.w !== w || cache.h !== h) {
    cache = { w, h, scenes: new Map() };
    layers.set(images, cache);
  }
  if (cache.scenes.has(run)) return cache.scenes.get(run);

  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  const width = Math.max(w, 438);
  const top = 36 - width * .094;
  c.drawImage(images[run.bg], (w-width)/2, top, width, width * 460/960);
  tracks(c, s);
  for (const [x, y] of portals) {
    shadow(c, x, y+10, 36);
    c.drawImage(images.tunnel, x-29, y-40, 58, 50);
  }
  if (run.night) {
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = '#7a8ddcd9';
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    for (const u of [.195, .219, .848, .861]) {
      const x = w/2 + (u-.5)*width, y = top + .148*width*9/16;
      glow(c, x, y, 11, '#ffab36');
      dot(c, x, y, 1.6, '#fff7c3');
    }
    for (const [x, y] of portals) {
      glow(c, x, y-12, 24, '#ffb4498c');
      dot(c, x, y-16, 2.7, '#ffdf84');
      dot(c, x, y-17, 1.7, '#fff6c8');
    }
  }
  cache.scenes.set(run, canvas);
  return canvas;
}

// Geçmiş kareler yerine makastan itibaren ray boyunca ölçülen mesafe.
function route({ fork, span, w }, lane) {
  const length = Math.hypot(span, lane * gap);
  const point = d => {
    const f = clamp(d / length);
    return { x: fork + d + (span-length)*f, y: middle + lane*gap*f };
  };
  return { point, length, end: length + w - 44 - fork - span };
}

function signals(c, s, t, flip) {
  const { images, run, fork, span } = s;
  const selected = t < flip ? run.wrong : run.lane;
  const { point, end } = route(s, selected);
  c.lineJoin = 'round';
  for (let d = t*32 % 22; d < end; d += 22) {
    const p = point(d), q = point(d+1);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(Math.atan2(q.y-p.y, q.x-p.x));
    for (const [color, width, y] of [['#805017', 4, 1], ['#ffda53', 2.7, 0]]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(-2.8, y-3.8);
      c.lineTo(2.5, y);
      c.lineTo(-2.8, y+3.8);
      c.stroke();
    }
    c.restore();
  }
  for (const l of lanes) {
    if (l === run.lane) continue;
    const k = pop(clamp((t-.35-l*.1)/.38));
    const x = fork + span + 9, y = laneY(l) + 9;
    shadow(c, x, y, 10*k);
    if (k > 0) c.drawImage(images.sign, x-11.5*k, y-32*k, 23*k, 32*k);
  }
  c.save();
  c.translate(fork, middle+6);
  const turn = pop(clamp((t-flip+.09)/.2));
  c.rotate(.64*(run.wrong + turn*(run.lane-run.wrong)));
  c.drawImage(images.lever, -6, -33, 13, 34);
  c.restore();
}

function coins(c, s, t, path, nose, speed) {
  const y = laneY(s.run.lane) - 11;
  for (let i = 0; i < 3; i++) {
    const d = path.length + (path.end - path.length) * (.18 + .36*i);
    const x = path.point(d).x;
    const age = (nose - d + 4)/speed;
    if (age > .45) continue;
    const k = clamp(age/.36);
    const size = 18 * (1-k*k) * (1+.24*Math.sin(6*k));
    const width = size * (.24 + .76*Math.abs(Math.cos(3*t+i*.68)));
    const cy = y + 1.5*Math.sin(5*t+i) - 29*(2*k-k*k);
    c.drawImage(s.images.coin, x-width/2, cy-size/2, width, size);
    if (age > 0) {
      const f = age/.45;
      for (let j = 0; j < 6; j++) {
        const a = j*Math.PI/3 + i;
        dot(c, x+Math.cos(a)*20*f, y-12+Math.sin(a)*18*f, 2*(1-f), j%2 ? '#ffcb34' : '#fff8ba');
      }
    }
  }
}

// Aksların arasındaki doğru, virajda gövdenin birden dönmesini önler.
function pose(path, d, axle) {
  const a = path.point(d-axle), b = path.point(d+axle);
  return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, angle: Math.atan2(b.y-a.y, b.x-a.x) };
}

function steam(c, path, t, distance, speed, chimney, height, w) {
  const tick = Math.floor(t*10);
  for (let i = tick-10; i <= tick; i++) {
    const age = t - i/10;
    const p = pose(path, distance - speed*age, 21);
    const x = p.x + chimney*Math.cos(p.angle) + (height-7)*Math.sin(p.angle);
    if (x < 20 || x > w-20) continue;
    const y = p.y + chimney*Math.sin(p.angle) - (height-7)*Math.cos(p.angle);
    c.save();
    c.globalAlpha = .9*clamp(1-age);
    c.translate(x-18*age, y-26*age);
    const r = (3+age*6)*(.85+.3*hash(i));
    dot(c, 0, 1, r, '#cec4b8');
    dot(c, 0, 0, r, '#f5eee1');
    dot(c, -r*.48, -r*.23, r*.67, '#fffaf1');
    dot(c, r*.45, -r*.4, r*.57, '#fffaf1');
    c.restore();
  }
}

function headlight(c, x, w) {
  if (x > w-15) return;
  c.save();
  c.globalAlpha = clamp((w-15-x)/20);
  c.beginPath();
  c.rect(15, 0, w-30, middle*2);
  c.clip();
  c.translate(x, middle-13);
  c.globalCompositeOperation = 'lighter';
  const beam = c.createLinearGradient(0, 0, 136, 0);
  beam.addColorStop(0, '#ffcf7399');
  beam.addColorStop(1, '#ffdf8200');
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(0, -3);
  c.lineTo(136, -37);
  c.lineTo(136, 37);
  c.lineTo(0, 3);
  c.fill();
  glow(c, 0, 0, 18, '#ffbd43');
  dot(c, 0, 0, 3, '#fff5bb');
  c.restore();
}

function train(c, s, path, t, distance, speed, half) {
  const { images, run, w } = s;
  const candy = run.train === 'lokum';
  const height = candy ? 46 : 44;
  const wagon = images['wagon_' + run.train];
  const width = 31 * wagon.width / wagon.height;
  c.save();
  // Tünelin dış yarısı vagonların önünde kalsın.
  c.beginPath();
  c.rect(15, 0, w-30, s.h);
  c.clip();
  steam(c, path, t, distance, speed, candy ? 17 : 24, height, w);
  c.strokeStyle = '#47382e';
  c.lineWidth = 4;
  c.beginPath();
  for (let d = distance; d >= distance-half-1.5*width; d -= 4) {
    const p = path.point(d);
    c.lineTo(p.x, p.y-5);
  }
  c.stroke();
  for (let i = 2; i >= 0; i--) {
    const d = i ? distance-half-width/2+2-(i-1)*(width-2) : distance;
    const p = pose(path, d, i ? 13 : half*.57);
    const bw = i ? width : half*2, bh = i ? 31 : height;
    const squash = (hash(Math.floor(t*10)+i*41)-.5)*.036;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    shadow(c, 0, 5, bw*.68);
    c.scale(1-squash/2, 1+squash);
    c.drawImage(i ? wagon : images['loco_'+run.train], -bw/2, 5-bh, bw, bh);
    c.restore();
  }
  c.restore();
}

function render(c, w, h, images, run, t) {
  const fork = w*.37;
  const span = Math.min(108, w*.26);
  const portals = [[18, middle], ...lanes.map(l => [w-18, laneY(l)])];
  const s = { w, h, images, run, fork, span, portals };
  const path = route(s, run.lane);
  const half = run.train === 'lokum' ? 26.5 : run.night ? 36.7 : 40.6;
  const speed = (w + 2*half + 78 + path.length-span) / 7.3;
  const nose = 12 + t*speed - fork;
  c.drawImage(scenery(s), 0, 0, w, h);
  signals(c, s, t, (fork-42)/speed);
  if (run.night) headlight(c, fork+nose-6, w);
  coins(c, s, t, path, nose, speed);
  train(c, s, path, t, nose-half, speed, half);
  if (run.night) {
    for (let i = 0; i < w/9; i++) {
      const x = hash(i)*w + 6*Math.sin(t*1.6+i);
      const y = (hash(i+100)*h + t*(11+hash(i)*14)) % h;
      dot(c, x, y, .6+hash(i+200), '#ebf5ff99');
    }
  }
}

const SCENE = {
  sources: Object.fromEntries(assets.map(name => [name, '/games/switch/'+name+'.webp'])),
  still: 3.05,
  draw(c, { w, h, t, images }) {
    const index = Math.floor(t/8) % 3;
    const time = t % 8;
    c.save();
    render(c, w, h, images, RUNS[index], time);
    if (time > 7.4) {
      const progress = (time-7.4)/.6;
      const radius = Math.hypot(w, h) * (.5-.5*Math.cos(Math.PI*progress));
      c.beginPath();
      c.arc(18, middle, radius, 0, 7);
      c.clip();
      render(c, w, h, images, RUNS[(index+1)%3], 0);
    }
    c.restore();
  },
};

export default function SwitchScene() {
  return (
    <div className="relative h-[190px] overflow-hidden rounded-card" style={{ backgroundColor: '#9cc953' }}>
      <canvas aria-hidden="true" className="block h-full w-full" ref={useSceneCanvas(SCENE)} />
    </div>
  );
}
