// Çizim döngüsü: ilerlemeyi yumuşatır, kamerayı ve ışığı kurar, kareyi çizer.
import { BufferAttribute, BufferGeometry, CanvasTexture, GLSL3, LinearFilter, LinearSRGBColorSpace, Mesh, PerspectiveCamera, RawShaderMaterial, Scene, Vector3, WebGLRenderer } from 'three';
import { ortakDegerler } from './malzeme.js';
import { BASLANGIC, kameraKur, pozYap } from './kamera.js';
import { binaYukle } from './sahne.js';
import { esyaKur } from './esya.js';

// Oyunun birimleriyle: fener kandela, lamba ve ay pişmiş dokunun çarpanı, dolgu lux
const AYAR = { fener: 420, lamba: 1.5, ay: 1.8, ayM: 0.7, dolgu: 3.8, dolguM: 0.62, no: 6, zil: 0.3, poz: 0.33 };
// Gaz lambasının sarısı, ayın mavisi ve merdiven boşluğunun soluk dolgusu
const LAMBA = [1, 0.7, 0.36];
const AY = [0.62, 0.78, 1];
const DOLGU = [0.9, 0.97, 1.08];
// Hızlı kaydıranın başı dönmesin: çekimlerin en kısa süresi (sn)
const KAPI_SURE = 1.1;
const INIS_SURE = 4.4;

const sinirla = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const DERECE = Math.PI / 180;
// Yumuşak gürültü: gaz lambasının alevi
const dalga = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const r = (n) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  return r(i) + (r(i + 1) - r(i)) * f * f * (3 - 2 * f);
};

// Yön ve eğim (derece) → birim vektör
const yone = (v, h, p) => v.set(Math.sin(h * DERECE) * Math.cos(p * DERECE), Math.sin(p * DERECE), -Math.cos(h * DERECE) * Math.cos(p * DERECE));

export function motorKur(canvas, { base = '/games/metropol-omega/bina/', quality = 'high', reduced = false, onReady, onFloor, onError } = {}) {
  const dusuk = quality === 'low';
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
  if (!gl) {
    onError?.(new Error('WebGL2 yok'));
    return null;
  }
  const cizer = new WebGLRenderer({ canvas, context: gl });
  cizer.outputColorSpace = LinearSRGBColorSpace;
  cizer.setClearColor(0x000000, 1);

  const sahne = new Scene();
  sahne.matrixWorldAutoUpdate = false;
  const kamera = new PerspectiveCamera(54, 1, 0.06, 140);
  const ortak = ortakDegerler();
  const iptal = new AbortController();
  const dprUst = dusuk ? 1.25 : 2;
  let dprKat = 1;

  let bina = null;
  let yol = null;
  let esya = null;
  let hazir = false;
  let etkin = false;
  let bitti = false;
  let cerceve = 0;
  let son = 0;
  let zaman = 0;
  let sure = 16;
  let yavas = 0;

  // İlerleme: hedef kaydırmadan gelir, g yayla ve sınırlı hızla izler
  let hedef = 0;
  let g = 0;
  let hiz = 0;
  let uyandi = true;
  let solma = 1;
  let kat = 0;
  let zil = -1;
  let gecis = null;
  let kirli = true;
  const poz = pozYap();
  const imlec = { x: 0, y: 0, hx: 0, hy: 0, var: false };
  let simsek = 0;
  let simsekAni = 6 + Math.random() * 5;

  const ileri = new Vector3();
  const sag = new Vector3();
  const ust = new Vector3();
  const numara = new Vector3();

  const ayriHat = (a, b) => a >= BASLANGIC.diyafon !== b >= BASLANGIC.diyafon;

  function boyutla() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, dprUst) * dprKat;
    cizer.setDrawingBufferSize(Math.max(1, r.width), Math.max(1, r.height), dpr);
    kamera.aspect = canvas.width / canvas.height;
    ortak.uEkran.value.x = canvas.width;
    ortak.uEkran.value.y = canvas.height;
    if (hazir) ciz(0);
  }

  /** Azaltılmış hareket: ekrandaki kare resme alınır ve yeni karenin üstünde solarak kalkar. */
  function gecisAl() {
    const { width, height } = canvas;
    if (!gecis || gecis.resim.width !== width || gecis.resim.height !== height) {
      gecis?.birak();
      const resim = document.createElement('canvas');
      resim.width = width;
      resim.height = height;
      const doku = new CanvasTexture(resim);
      doku.generateMipmaps = false;
      doku.minFilter = LinearFilter;
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const mal = new RawShaderMaterial({
        glslVersion: GLSL3,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { tKare: { value: doku }, uA: { value: 0 } },
        vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'precision highp float; uniform sampler2D tKare; uniform float uA; in vec2 vUv; out vec4 cikis; void main() { cikis = vec4(texture(tKare, vUv).rgb, uA * uA * (3. - 2. * uA)); }',
      });
      const ag = new Mesh(geo, mal);
      ag.frustumCulled = false;
      ag.renderOrder = 99;
      sahne.add(ag);
      gecis = {
        resim,
        doku,
        ag,
        a: mal.uniforms.uA,
        birak() {
          sahne.remove(ag);
          [geo, mal, doku].forEach((x) => x.dispose());
        },
      };
    }
    gecis.ag.visible = false;
    cizer.render(sahne, kamera);
    gecis.resim.getContext('2d').drawImage(canvas, 0, 0);
    gecis.doku.needsUpdate = true;
    gecis.a.value = 1;
  }

  function ilerle(dt) {
    if (uyandi) {
      // Sahne ekran dışındayken yol alınmaz; dönünce kaydırmanın yerinden açılır
      solma = reduced || !ayriHat(g, hedef) ? 1 : 0;
      g = reduced ? durak(hedef) : hedef;
      hiz = 0;
      uyandi = false;
      return;
    }
    if (reduced) {
      const h = durak(hedef);
      if (h !== g) {
        gecisAl();
        g = h;
      } else if (gecis) gecis.a.value = Math.max(0, gecis.a.value - dt / 0.7);
      if (gecis) gecis.ag.visible = gecis.a.value > 0;
      return;
    }
    if (ayriHat(g, hedef)) {
      solma = Math.max(0, solma - dt * 5);
      if (solma > 0) return;
      g = hedef;
      hiz = 0;
      return;
    }
    solma = Math.min(1, solma + dt * 3);
    const w = 6.5;
    const enCok = g >= BASLANGIC.inis1 && g < BASLANGIC.diyafon ? 1 / INIS_SURE : 1 / KAPI_SURE;
    hiz = sinirla(hiz + (w * w * (hedef - g) - 2 * w * hiz) * dt, -enCok, enCok);
    g += hiz * dt;
  }
  const durak = (x) => {
    const ayni = yol.duraklar.filter((d) => !ayriHat(d, x));
    return ayni.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  };

  function ciz(dt) {
    if (bitti) return;
    if (!reduced) zaman += dt;
    ilerle(dt);
    yol.poz(g, poz, kamera.aspect);

    // İmleç gecikmeyle izlenir; dokunmatikte ağır bir salınım yerini tutar
    if (!imlec.var) {
      imlec.hx = Math.sin(zaman * 0.31) * 0.14 + Math.sin(zaman * 0.13 + 1) * 0.08;
      imlec.hy = Math.sin(zaman * 0.23 + 2) * 0.1;
    }
    const iz = dt ? 1 - Math.exp(-dt * 7) : 1;
    imlec.x += (imlec.hx - imlec.x) * iz;
    imlec.y += (imlec.hy - imlec.y) * iz;

    // Kamera
    kamera.fov = (Math.atan(poz.ta) * 2) / DERECE;
    kamera.position.set(poz.x, poz.y, poz.z);
    yone(ileri, poz.h, poz.p);
    numara.copy(kamera.position).add(ileri);
    kamera.lookAt(numara);
    kamera.updateMatrixWorld();
    const e = kamera.matrixWorld.elements;
    sag.set(e[0], e[1], e[2]);
    ust.set(e[4], e[5], e[6]);
    // Kapının önünde baş imleci izler: mercek kayması duvarı yerinde tutar, yalnız öndekiler oynar
    const bas = reduced ? 0 : 1 - poz.merdiven;
    const [bx, by] = [imlec.x * 0.18 * bas, imlec.y * 0.08 * bas];
    kamera.position.addScaledVector(sag, bx).addScaledVector(ust, by);
    kamera.updateMatrixWorld();
    kamera.updateProjectionMatrix();
    kamera.projectionMatrix.elements[8] = poz.ox - bx / (poz.d * poz.ta * kamera.aspect);
    kamera.projectionMatrix.elements[9] = poz.oy - by / (poz.d * poz.ta);

    // İkinci kapıya varış ve geri dönüş birer kez bildirilir
    if (!ayriHat(g, 0)) {
      const t = g - BASLANGIC.inis1;
      const yeni = t > 0.93 ? 1 : t < 0.8 ? 0 : kat;
      if (yeni !== kat) {
        kat = yeni;
        onFloor?.(kat);
      }
    }

    // Fener de imleci izler; inişin sonunda numaraya döner
    const serbest = 1 - poz.plaka * 0.85;
    const fk = ortak.uFenerK.value.copy(kamera.position).addScaledVector(sag, 0.05).addScaledVector(ust, -0.07);
    numara.copy(ortak.uNoK.value).sub(fk);
    numara.y -= yol.H * Math.round((1.5 - poz.y) / yol.H) + 0.3;
    yone(ortak.uFenerY.value, poz.fh, poz.fp)
      .addScaledVector(sag, poz.ox * poz.ta * kamera.aspect)
      .addScaledVector(ust, poz.oy * poz.ta)
      .normalize()
      .lerp(numara.normalize(), poz.plaka)
      .addScaledVector(sag, imlec.x * 0.75 * serbest * Math.min(poz.ta * kamera.aspect, 0.9))
      .addScaledVector(ust, imlec.y * 0.75 * serbest * poz.ta)
      .normalize();

    // Şimşek: tek çakma, yumuşak sönme
    if (!reduced && zaman > simsekAni) {
      simsek = 1;
      simsekAni = zaman + 9 + Math.random() * 9;
    }
    simsek *= Math.exp(-dt * 3.4);
    if (simsek < 0.002) simsek = 0;
    ortak.uSimsek.value = simsek;

    const titre = reduced ? 1 : 0.91 + 0.07 * dalga(zaman * 7.1) + 0.11 * dalga(zaman * 1.9 + 40);
    const renk = (u, r, k, ek = 0) => u.value.setRGB(r[0] * k + ek, r[1] * k + ek, r[2] * k + ek);
    renk(ortak.uFener, bina.json.gameReference.flashlight.color, poz.fener * AYAR.fener);
    renk(ortak.uAy, AY, AYAR.ay * (1 - poz.merdiven * AYAR.ayM) * (1 + simsek * 3.2), simsek * 0.5);
    renk(ortak.uLamba, LAMBA, poz.lamba * AYAR.lamba * titre);
    renk(ortak.uDolgu, DOLGU, AYAR.dolgu * (1 - poz.merdiven * AYAR.dolguM) * (0.35 + 0.65 * poz.lamba));
    renk(ortak.uNo, [1, 0.94, 0.84], AYAR.no * poz.lamba);
    esya.uAlev.value = titre * poz.lamba;

    // Ziller: yanan isimliğin ışığı eskisinden yenisine kayar
    const z = ortak.uZil.value;
    let top = 0;
    let yer = 0;
    for (let i = 0; i < 6; i++) {
      z[i] += ((i === zil ? 1 : 0) - z[i]) * (dt ? 1 - Math.exp(-dt * 12) : 1);
      top += z[i];
      yer += z[i] * bina.isimlik[i][1];
    }
    const zk = ortak.uZilK.value;
    if (top > 0.001) zk.y = yer / top;
    zk.w = Math.min(top, 1) * AYAR.zil;

    ortak.uEkran.value.z = zaman % 600;
    ortak.uCikis.value.x = AYAR.poz;
    ortak.uCikis.value.w = solma;
    ortak.uPerde.value = reduced ? 0 : 1;
    cizer.render(sahne, kamera);
  }

  /** Azaltılmış harekette değişen bir şey yoksa kare yeniden çizilmez. */
  const duruyor = () => reduced && !kirli && !uyandi && durak(hedef) === g && !(gecis?.a.value > 0)
    && ortak.uZil.value.every((v, i) => Math.abs(v - (i === zil ? 1 : 0)) < 0.004) && Math.abs(imlec.hx - imlec.x) + Math.abs(imlec.hy - imlec.y) < 0.002;

  function kare(simdi) {
    if (!etkin || bitti) return;
    cerceve = requestAnimationFrame(kare);
    const dt = son ? Math.min(0.05, Math.max(0, (simdi - son) / 1000)) : 0.016;
    if (duruyor()) {
      son = 0;
      return;
    }
    // Kare 22 ms'i aşıyorsa çözünürlük kademe kademe düşer
    if (son) {
      sure += (simdi - son - sure) * 0.06;
      yavas = sure > 22 ? yavas + dt : Math.max(0, yavas - dt);
      if (yavas > 1.2 && dprKat > 0.5) {
        dprKat *= 0.82;
        yavas = 0;
        sure = 16;
        boyutla();
      }
    }
    son = simdi;
    kirli = false;
    ciz(dt);
  }
  function baslat() {
    cancelAnimationFrame(cerceve);
    son = 0;
    kirli = true;
    if (etkin && hazir && !bitti) cerceve = requestAnimationFrame(kare);
  }

  function birak() {
    gecis?.birak();
    gecis = null;
    esya?.birak();
    bina?.birak();
  }
  // Bağlam kaybolunca eski kaynaklar hemen bırakılır; geri gelince three hepsini yeniden yükler
  const kayip = (o) => {
    o.preventDefault();
    cancelAnimationFrame(cerceve);
    birak();
  };
  const geri = () => {
    boyutla();
    baslat();
  };
  canvas.addEventListener('webglcontextlost', kayip);
  canvas.addEventListener('webglcontextrestored', geri);

  async function yukle() {
    bina = await binaYukle({ base, dusuk, ortak, sinyal: iptal.signal, aniso: Math.min(dusuk ? 2 : 8, cizer.capabilities.getMaxAnisotropy()) });
    const J = bina.json;
    esya = await esyaKur({ bina, ortak, base, dusuk, sinyal: iptal.signal });
    if (bitti) return;
    yol = kameraKur(J, { sakin: reduced });
    const N = new Vector3(...J.plate.normal);
    ortak.uAyYon.value.set(...J.lights.moonWindow.direction).negate().normalize();
    ortak.uDolguYon.value.set(N.x * 0.7 + N.z * 0.35, 0.9, N.z * 0.7 - N.x * 0.35).normalize();
    ortak.uLambaK.value.set(...J.lights.lamp.position);
    ortak.uNoK.value.set(...J.plate.center).addScaledVector(N, 0.75);
    ortak.uZilK.value.set(...bina.isimlik[0], 0).addScaledVector(N, 0.03);
    ortak.uKatBoy.value = J.storeyHeight;
    sahne.add(...bina.aglar, ...esya.aglar);
    // Dokular tek tek, gölgelendiriciler arka planda hazırlanır; sayfanın kaydırması takılmaz
    for (const d of [...(await bina.dokular()), ...esya.dokular]) {
      if (bitti) return;
      if (d) cizer.initTexture(d);
      await new Promise((r) => setTimeout(r, 0));
    }
    await cizer.compileAsync(sahne, kamera);
    if (bitti) return;
    hazir = true;
    boyutla();
    uyandi = true;
    onReady?.();
    baslat();
  }
  yukle().catch((h) => {
    if (!bitti && h?.name !== 'AbortError') onError?.(h);
  });

  return {
    setProgress(ad, t) {
      if (ad in BASLANGIC) hedef = BASLANGIC[ad] + sinirla(t);
    },
    /** -1..1; yukarı ve sağ artı. */
    setPointer(nx, ny) {
      imlec.var = true;
      imlec.hx = sinirla(nx, -1, 1);
      imlec.hy = sinirla(ny, -1, 1);
    },
    ring(i) {
      zil = i;
    },
    setActive(v) {
      if (etkin === !!v) return;
      etkin = !!v;
      uyandi = true;
      if (etkin) baslat();
      else cancelAnimationFrame(cerceve);
    },
    resize: boyutla,
    dispose() {
      bitti = true;
      etkin = false;
      iptal.abort();
      cancelAnimationFrame(cerceve);
      canvas.removeEventListener('webglcontextlost', kayip);
      canvas.removeEventListener('webglcontextrestored', geri);
      if (!gl.isContextLost()) {
        birak();
        cizer.resetState();
      }
      cizer.dispose();
    },
  };
}
