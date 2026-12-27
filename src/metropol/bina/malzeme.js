// Bütün yüzeyler tek gölgelendiriciden geçer: pişmiş ışık + fener + ucuz parlama,
// ardından ton eşleme, gren ve kenar kararması. Ayrı bir son işlem geçişi yok.
import { Color, DoubleSide, FrontSide, GLSL3, RawShaderMaterial, Vector3, Vector4 } from 'three';

/** Her malzemenin paylaştığı değerler; kare başına bir kez yazılır. */
export function ortakDegerler() {
  return {
    uAy: { value: new Color() },
    uLamba: { value: new Color() },
    uDolgu: { value: new Color() },
    uAyYon: { value: new Vector3(0.638, 0.417, -0.647) },
    uDolguYon: { value: new Vector3(0, 1, 0) },
    uLambaK: { value: new Vector3() },
    uFenerK: { value: new Vector3() },
    uFenerY: { value: new Vector3(0, 0, -1) },
    uFener: { value: new Color() },
    uKoni: { value: 0.44 },
    uNoK: { value: new Vector3() },
    uNo: { value: new Color() },
    uZil: { value: new Float32Array(6) },
    uZilK: { value: new Vector4() }, // yanan plakanın önü, w güç
    uCikis: { value: new Vector4(0.117, 0.018, 0.8, 1) }, // pozlama, gren, kenar kararması, solma
    uEkran: { value: new Vector3(1, 1, 0) }, // en, boy, zaman
    uKatBoy: { value: 3.57 },
    uSimsek: { value: 0 },
    uPerde: { value: 1 },
  };
}

const KOSE = /* glsl */ `
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uKatBoy, uPerde;
uniform vec3 uEkran, uBasYon;
uniform float uZil[6];
in vec3 position;
in vec3 normal;
in vec2 uv;
in float aKat;
#ifdef ISIKDOKU
in vec2 uv1;
out vec2 vUv1;
#endif
#ifdef BOYALI
in vec3 color;
out vec3 vBoya;
#endif
#ifdef SIRALI
in float aNo;
flat out int vNo;
#endif
out vec3 vK;
out vec3 vY;
out vec3 vN;
out vec2 vUv;
void main() {
  vec3 p = position;
  #if TUR == 3
    // Perde korniş hizasında sabit, aşağı indikçe serbest
    float s = clamp(-p.y / 2.3, 0., 1.);
    float z = uEkran.z;
    float d = sin(z * .83 + p.y * 2.1) * .6 + sin(z * 1.37 + p.y * 3.7 + p.x * 5.) * .4;
    p.xz += vec2(.6, .8) * d * s * s * .035 * uPerde;
  #endif
  vec4 y = modelMatrix * vec4(p, 1.);
  #ifdef SIRALI
    vNo = int(aNo + .5);
    // Basılan düğme duvara doğru iki milim girer
    y.xyz += uBasYon * uZil[vNo] * .002;
  #endif
  vY = y.xyz;
  y.y -= uKatBoy * aKat;
  vK = y.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  #ifdef ISIKDOKU
    vUv1 = uv1;
  #endif
  #ifdef BOYALI
    vBoya = color;
  #endif
  gl_Position = projectionMatrix * viewMatrix * y;
}`;

/** Işık, fener ve çıkış: manzara ve alev de bunu kullanır. */
export const ISIK = /* glsl */ `
uniform vec3 cameraPosition;
uniform vec3 uAy, uLamba, uDolgu, uAyYon, uDolguYon, uLambaK;
uniform vec3 uFenerK, uFenerY, uFener, uNoK, uNo;
uniform float uKoni, uSimsek;
uniform vec4 uCikis, uZilK;
uniform vec3 uEkran;

float rastgele(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

// Fener: içi parlak, kenarı yumuşak bir daire; dışarı yalnız ince bir sızıntı kalır
vec3 fener(vec3 k, out vec3 l) {
  vec3 d = k - uFenerK;
  float m2 = dot(d, d);
  vec3 y = d * inversesqrt(m2);
  l = -y;
  float ic = dot(y, uFenerY);
  if (ic <= 0.) return vec3(0.);
  float u = sqrt(max(1. - ic * ic, 0.)) / (ic * uKoni);
  float dis = 1. - smoothstep(.8, 1.02, u);
  float gobek = exp(-u * u * 2.6);
  // Yansıtıcının halkası
  float halka = .34 + .66 * gobek + .05 * smoothstep(.55, .72, u) * (1. - smoothstep(.74, .9, u));
  // Uzaklıkla sönme yakında yumuşatılır; göz de dibindeki duvara alışır
  return uFener * (dis * halka + .01 * (1. - smoothstep(1., 2.4, u))) / (m2 + .7);
}

float dagilim(float nh, float a) { float a2 = a * a; float d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
vec3 parla(vec3 n, vec3 v, vec3 l, float a, vec3 f0) {
  vec3 h = normalize(v + l);
  float nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  return (f0 + (1. - f0) * pow(1. - vh, 5.)) * min(dagilim(nh, a) * .25, 8.);
}

vec3 ton(vec3 c) {
  c *= uCikis.x / .6;
  c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c;
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
  c = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c;
  c = clamp(c, 0., 1.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}

vec3 cila(vec3 c) {
  vec2 e = gl_FragCoord.xy / uEkran.xy - .5;
  c *= 1. - uCikis.z * dot(e, e);
  c += (rastgele(gl_FragCoord.xy + fract(uEkran.z) * 61.) - .5) * uCikis.y;
  return c * uCikis.w;
}`;

const PARCA = /* glsl */ `
precision highp float;
precision highp sampler2D;
${ISIK}
uniform vec4 uRenk;
uniform vec3 uIsima, uOlcek, uOn;
uniform float uPuruz, uMetal, uNormal, uMum;
uniform float uZil[6];
#ifdef RENKDOKU
uniform sampler2D tRenk;
#endif
#ifdef ORMDOKU
uniform sampler2D tOrm;
#endif
#ifdef NORMALDOKU
uniform sampler2D tNormal;
#endif
#ifdef ISIKDOKU
uniform sampler2D tIsik;
in vec2 vUv1;
#endif
#ifdef ISIMADOKU
uniform sampler2D tIsima;
#endif
#ifdef BOYALI
in vec3 vBoya;
#endif
#ifdef SIRALI
flat in int vNo;
#endif
in vec3 vK;
in vec3 vY;
in vec3 vN;
in vec2 vUv;
out vec4 cikis;

void main() {
  vec4 taban = uRenk;
  #if TUR == 5
    // Kapı numarası küçükken de okunsun: bir üst mip'ten dört örnek
    vec2 ax = dFdx(vUv) * .25, ay = dFdy(vUv) * .25;
    taban *= .25 * (texture(tRenk, vUv + ax + ay, -1.) + texture(tRenk, vUv + ax - ay, -1.) + texture(tRenk, vUv - ax + ay, -1.) + texture(tRenk, vUv - ax - ay, -1.));
  #elif defined(RENKDOKU)
    taban *= texture(tRenk, vUv);
  #endif
  #ifdef BOYALI
    taban.rgb *= vBoya;
  #endif
  #ifdef KES
    if (taban.a < .5) discard;
  #endif
  float puruz = uPuruz, metal = uMetal, ao = 1.;
  #ifdef ORMDOKU
    vec3 orm = texture(tOrm, vUv).rgb;
    ao = orm.r; puruz *= orm.g; metal *= orm.b;
  #endif
  vec3 yuz = normalize(vN);
  if (!gl_FrontFacing) yuz = -yuz;
  vec3 q1 = dFdx(vK), q2 = dFdy(vK);
  #ifdef KOSELI
    // Sadeleşen taşlarda bazı köşe normalleri yüzden kopuk; oralarda yüzün kendi yönü geçerli
    vec3 duz = normalize(cross(q1, q2));
    yuz = normalize(mix(duz, yuz, smoothstep(.55, .9, dot(duz, yuz))));
  #endif
  vec3 n = yuz;
  #ifdef NORMALDOKU
    // Teğet uzayı türevden: modelde teğet taşınmıyor
    vec2 s1 = dFdx(vUv), s2 = dFdy(vUv);
    vec3 c2 = cross(q2, n), c1 = cross(n, q1);
    vec3 tg = c2 * s1.x + c1 * s2.x, bt = c2 * s1.y + c1 * s2.y;
    float boy = max(dot(tg, tg), dot(bt, bt));
    if (boy > 0.) {
      vec3 nd = texture(tNormal, vUv).xyz * 2. - 1.;
      nd.xy *= uNormal;
      n = normalize(mat3(tg * inversesqrt(boy), bt * inversesqrt(boy), n) * nd);
    }
  #endif
  vec3 v = normalize(cameraPosition - vK);
  vec3 f0 = mix(vec3(.04), taban.rgb, metal);
  vec3 yayin = taban.rgb * (1. - metal);
  float a = max(puruz * puruz, .06);

  // Pişmiş ışık: R ay, G lamba, B örtülme
  vec3 ld = uLambaK - vY;
  float l2 = dot(ld, ld);
  vec3 lambaYon = ld * inversesqrt(l2);
  vec3 ayE, lambaE;
  float ort;
  #ifdef ISIKDOKU
    vec3 il = texture(tIsik, vUv1).rgb;
    il = il * il * uOlcek;
    ayE = uAy * il.r; lambaE = uLamba * il.g; ort = il.b;
    #if defined(SIRALI) && TUR == 0
      // Düğmelerin ışığı tek noktadan okunur; yuvarlaklığı lambanın yönü verir
      lambaE *= .45 + 1.5 * max(dot(n, lambaYon), 0.);
    #endif
  #else
    lambaE = uLamba * uMum * (max(dot(n, lambaYon), 0.) * .85 + .15) / (l2 + .06);
    ayE = uAy * (2.2 + 5. * max(dot(n, uAyYon), 0.)) * min(uMum, 1.);
    ort = min(uMum, 1.);
  #endif
  // Yumuşak dolgu: yukarıdan ve merdiven tarafından gelir, basamağın üstünü alnından ayırır
  float yon = dot(n, uDolguYon) * .5 + .5;
  vec3 dolguE = uDolgu * ort * (.25 + 1.1 * yon * yon);
  // Numaranın önündeki zayıf dolgu
  vec3 nd1 = uNoK - vY;
  float n2 = dot(nd1, nd1);
  dolguE += uNo * max(dot(n, nd1) * inversesqrt(n2), 0.) / (n2 * n2 + .12);
  #ifdef ZILLI
    // Yanan isimlik çevresindeki pirinci ve duvarı da ısıtır
    vec3 zd = uZilK.xyz - vY;
    float z2 = dot(zd, zd);
    dolguE += vec3(1., .74, .42) * uZilK.w * (max(dot(n, zd) * inversesqrt(z2), 0.) * .8 + .2) / (z2 + .0012);
  #endif
  vec3 E = (ayE + lambaE + dolguE) * ao;
  vec3 fl;
  vec3 fE = fener(vK, fl);
  float nl = max(dot(n, fl), 0.);

  vec3 c = yayin * (E + fE * nl) * .3183;
  // Parlama. Lambanın camı ve pencere geniş kaynaktır: izleri leke değil, yayvan bir ışıltı.
  c += fE * nl * parla(n, v, fl, a, f0);
  c += lambaE * ao * parla(n, v, lambaYon, clamp(a + .16 / sqrt(l2), .38, .8), f0) * .5;
  c += ayE * ao * parla(n, v, uAyYon, max(a, .3), f0) * .5;
  // Çevre yansıması yok; metal kararmasın diye ışığın bir kısmı yansıma sayılır
  c += f0 * E * .3183 * (.35 + .65 * (1. - puruz)) * metal;
  // Cila ve yağlı boya sıyırma açısında dolguyu yansıtır
  float sr = pow(1. - max(dot(n, v), 0.), 5.) * (1. - puruz);
  c += uDolgu * ort * ao * (f0 + sr * .8) * (.3 + .7 * max(dot(reflect(-v, n), uDolguYon), 0.)) * .3183;

  vec3 isima = uIsima;
  #ifdef ISIMADOKU
    isima *= texture(tIsima, vUv).rgb * (1. + uSimsek * 5.);
  #endif
  #if TUR == 1
    // Yalnız ön yüz ışır
    isima *= uZil[vNo] * smoothstep(.3, .95, dot(yuz, uOn));
  #endif
  float alfa = taban.a;
  #if TUR == 2
    // Cam: yalnız yansıması görünür
    float fr = pow(1. - max(dot(n, v), 0.), 4.);
    alfa = mix(taban.a, .85, fr);
    c += (uAy * 14. + uDolgu) * fr * .05;
  #endif
  #if TUR == 4
    // Lambanın şişesi: ortası görünmez, kenarında alevin ışığı
    float ke = pow(1. - abs(dot(n, v)), 2.5);
    alfa = .04 + .5 * ke;
    c = c * .2 + uLamba * ke * .35;
  #endif
  #if TUR == 3
    // Tül arkadan aydınlanır
    c += taban.rgb * uAy * 3.2 * (.35 + .65 * max(dot(-n, uAyYon), 0.));
  #endif
  // Uzak katlar karanlığa gömülür
  c = c * (1. - smoothstep(4.2, 7., abs(vK.y - cameraPosition.y))) + isima;
  cikis = vec4(cila(ton(c)), alfa);
}`;

const TURLER = { plaka: 1, cam: 2, perde: 3, sise: 4, kapi_no: 5 };

/**
 * @param m glb malzeme kaydı
 * @param secim { ortak, dokular: {renk, orm, normal, isima, isik}, olcek, boyali, sirali, zilli, basYon, isima, mum }
 */
export function malzemeKur(m, secim) {
  const d = secim.dokular || {};
  const tanim = { TUR: TURLER[m.ad] || 0 };
  if (d.renk) tanim.RENKDOKU = 1;
  if (d.orm) tanim.ORMDOKU = 1;
  if (d.normal) tanim.NORMALDOKU = 1;
  if (d.isima) tanim.ISIMADOKU = 1;
  if (d.isik) tanim.ISIKDOKU = 1;
  if (secim.boyali) tanim.BOYALI = 1;
  if (secim.sirali) tanim.SIRALI = 1;
  if (secim.zilli) tanim.ZILLI = 1;
  if (m.kes) tanim.KES = 1;
  if (['mermer', 'siva', 'yesil_boya'].includes(m.ad)) tanim.KOSELI = 1;
  const bas = new Vector3(...(secim.basYon || [0, 0, 0]));
  return new RawShaderMaterial({
    name: m.ad,
    glslVersion: GLSL3,
    vertexShader: KOSE,
    fragmentShader: PARCA,
    defines: tanim,
    uniforms: {
      ...secim.ortak,
      uRenk: { value: new Vector4(...m.renk) },
      uIsima: { value: new Vector3(...(secim.isima || m.isima)) },
      uPuruz: { value: m.puruz },
      uMetal: { value: m.metal },
      uNormal: { value: m.normalOlcek },
      uMum: { value: secim.mum ?? 1 },
      uOlcek: { value: new Vector3(...(secim.olcek || [1, 1, 1])) },
      uBasYon: { value: bas },
      uOn: { value: bas.clone().negate() },
      tRenk: { value: d.renk || null },
      tOrm: { value: d.orm || null },
      tNormal: { value: d.normal || null },
      tIsima: { value: d.isima || null },
      tIsik: { value: d.isik || null },
    },
    side: m.cift ? DoubleSide : FrontSide,
    transparent: !!m.saydam,
    depthWrite: !m.saydam,
  });
}
