// Modelde olmayan parçalar: pencerenin ardındaki Boğaz ve gaz lambasının alevi.
import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, Mesh, RawShaderMaterial, Vector2, Vector3 } from 'three';
import { ISIK } from './malzeme.js';
import { dokuYap, resimAl } from './sahne.js';

const BAS = /* glsl */ `precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
`;
const DORTGEN = { oz: { position: { dizi: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), n: 3 } }, indis: new Uint16Array([0, 1, 2, 0, 2, 3]) };

function manzara({ ortak, json, gece, simsek, kesit }) {
  const y = json.lights.moonWindow;
  const n = new Vector3(-y.direction[0], 0, -y.direction[2]).normalize();
  const uzak = 90;
  const en = 2 * uzak * Math.tan((76 * Math.PI) / 360);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(DORTGEN.oz.position.dizi, 3));
  g.setIndex(new BufferAttribute(DORTGEN.indis, 1));
  return new Mesh(g, new RawShaderMaterial({
    glslVersion: GLSL3,
    uniforms: {
      ...ortak,
      tGece: { value: gece },
      tSimsek: { value: simsek },
      uOrta: { value: new Vector3(y.windowPoint[0] + n.x * uzak, 0, y.windowPoint[2] + n.z * uzak) },
      uSag: { value: new Vector3(-n.z, 0, n.x) },
      uBoyut: { value: new Vector2(en, (en * 9) / 16) },
      uKesit: { value: new Vector2(...kesit) },
    },
    vertexShader: /* glsl */ `${BAS}
      uniform vec3 uOrta, uSag, cameraPosition; uniform vec2 uBoyut;
      in vec3 position; out vec2 vUv;
      void main() {
        // Ufuk hep göz hizasında kalır; yatayda gerçek paralaks
        vec3 k = uOrta + uSag * position.x * uBoyut.x * 1.5 + vec3(0., cameraPosition.y + (position.y * 1.5 + .06) * uBoyut.y, 0.);
        vUv = vec2(position.x * 1.5 + .5, .47 - position.y * 1.5);
        gl_Position = projectionMatrix * viewMatrix * vec4(k, 1.);
      }`,
    fragmentShader: /* glsl */ `${ISIK.replace('uniform vec3 cameraPosition;', 'precision highp float;\nuniform vec3 cameraPosition;')}
      uniform sampler2D tGece, tSimsek; uniform vec2 uKesit;
      in vec2 vUv; out vec4 cikis;
      void main() {
        // Telefon görseli dar; kenarında aynalanır ki pencerede çizgi çizgi uzamasın
        float yan = (vUv.x - uKesit.x) / (uKesit.y - uKesit.x);
        vec2 u = vec2(1. - abs(1. - mod(yan, 2.)), clamp(vUv.y, 0., 1.));
        // Şimşek yalnız göğü açar; şehir on iki gündür karanlık
        float gok = smoothstep(.5, .4, u.y);
        vec3 c = mix(texture(tGece, u).rgb, texture(tSimsek, u).rgb, uSimsek * gok) * (1. + uSimsek * 1.2 * (1. - gok));
        vec2 d = max(abs(vUv - .5) - .5, 0.);
        c *= 1. - smoothstep(0., .5, max(d.x, d.y)) * .7;
        // Görsel zaten ekran için; ton eğrisinden geçmez
        cikis = vec4(cila(pow(c, vec3(1. / 2.2)) * .92), 1.);
      }`,
  }));
}

export async function esyaKur({ bina, ortak, base, dusuk, sinyal }) {
  const J = bina.json;
  const aglar = [];
  const atilacak = [];
  const ekle = (a, sira) => {
    a.frustumCulled = false;
    a.renderOrder = sira;
    aglar.push(a);
    atilacak.push(a.geometry, a.material);
  };

  // Boğaz
  const on = `${base}../sahil/${dusuk ? 'm' : 'g'}-`;
  let kesit = [0, 1];
  if (dusuk) {
    const p = await fetch(`${base}../sahil/plaka.json`, { signal: sinyal }).then((y) => y.json()).catch(() => null);
    if (p?.mobilKesit) kesit = p.mobilKesit;
  }
  const [gece, simsek] = await Promise.all(['karanlik', 'simsek'].map((ad) => resimAl(`${on}${ad}.webp`, sinyal).then((r) => dokuYap(r, { renk: true, yinele: false }), () => null)));
  const dokular = [gece, simsek].filter(Boolean);
  atilacak.push(...dokular);
  if (gece) ekle(manzara({ ortak, json: J, gece, simsek: simsek || gece, kesit }), 1);

  // Gaz lambasının alevi: tek dörtgen
  const uAlev = { value: 1 };
  ekle(new Mesh(bina.cogalt(DORTGEN), new RawShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...ortak, uAlev },
    vertexShader: /* glsl */ `${BAS}
      uniform vec3 uLambaK; uniform float uKatBoy; in vec3 position; in float aKat; out vec2 vUv;
      void main() {
        vUv = position.xy;
        vec4 g = viewMatrix * vec4(uLambaK - vec3(0., uKatBoy * aKat, 0.), 1.);
        g.xy += position.xy * .34;
        gl_Position = projectionMatrix * g;
      }`,
    fragmentShader: /* glsl */ `precision highp float;
      uniform vec4 uCikis; uniform vec3 uEkran; uniform float uAlev;
      in vec2 vUv; out vec4 cikis;
      void main() {
        // Fitilin üstünde damla biçimli alev, çevresinde yumuşak hale
        vec2 p = vUv * .34;
        float z = uEkran.z;
        p.x += sin(z * 9. + p.y * 60.) * .0012 * smoothstep(0., .03, p.y);
        float yk = (p.y + .012) / (.034 * (.85 + .3 * uAlev));
        float gen = .0085 * sqrt(max(yk, 0.)) * (1. - smoothstep(.2, 1., yk));
        float alev = (1. - smoothstep(gen * .5, gen, abs(p.x))) * step(0., yk);
        float hale = exp(-dot(p, p) * 150.) * .05 + exp(-dot(p, p) * 2400.) * .5;
        vec3 c = vec3(1., .66, .28) * (alev * 3.2 + hale) + vec3(1., .9, .7) * alev * (1. - smoothstep(0., .6, yk)) * 2.;
        vec2 e = gl_FragCoord.xy / uEkran.xy - .5;
        cikis = vec4(c * uAlev * (1. - uCikis.z * dot(e, e)) * uCikis.w, 1.);
      }`,
  })), 5);

  return {
    aglar,
    dokular,
    uAlev,
    birak: () => atilacak.forEach((x) => x.dispose()),
  };
}
